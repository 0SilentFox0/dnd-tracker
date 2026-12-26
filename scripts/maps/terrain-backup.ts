#!/usr/bin/env tsx
/**
 * Backup / protect / restore of a world map before terrain art is injected. The local DB is a prod copy
 * but Storage is shared with prod: the first bake deletes the released imageUrl object, so `protect`
 * points the LOCAL row at a copy and leaves the original (still referenced by prod) alone.
 * `restore` re-protects the same way: the local row ends up on a fresh copy of the original, never on the prod object.
 * Files of a removed terrain_art stay in the shared Storage as orphans; NEVER run the terrain file sweep locally.
 * Dry run by default; --apply executes. Storage writes (protect/restore) also need --allow-remote.
 *
 *   pnpm exec tsx --env-file=.env.local --tsconfig tsconfig.scripts.json scripts/maps/terrain-backup.ts backup --map <id> [--out <dir>] [--apply]
 *   ... protect --map <id> [--manifest <path>] [--apply] [--allow-remote]
 *   ... restore --manifest <path> [--apply] [--allow-remote]
 */
import type { Prisma } from '@prisma/client';
import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

import { WORLD_MAPS_BUCKET } from '@/lib/constants/campaign/world';
import { createAdminClient } from '@/lib/supabase/admin';
import { copyStorageObject } from '@/lib/supabase/storage/copy-object';
import { bucketObjectPath } from '@/lib/utils/common/image-url';
import {
    backupDirName,
    type BackupManifest,
    filesToBackup,
    isFreshManifest,
    protectPlan,
    restorePlan,
    type TerrainArtRow,
} from '@/scripts/maps/lib/terrain-backup-plan';
import { assertSeedTarget } from '@/scripts/shared/db-target/seed-target';

const BACKUP_ROOT = join(homedir(), 'Work/terrain-src/backup');

const flag = (argv: string[], name: string) => {
    const i = argv.indexOf(name);

    return i >= 0 ? argv[i + 1] : undefined;
};

const need = (v: string | undefined, name: string) => {
    if (!v) throw new Error(`${name} is required`);

    return v;
};

const sha256 = (buf: Buffer) => createHash('sha256').update(buf).digest('hex');

const localName = (url: string) =>
    (bucketObjectPath(url, WORLD_MAPS_BUCKET) ?? url).replaceAll('/', '_');

async function loadMap(mapId: string) {
    const { prisma } = await import('@/lib/db');

    const map = await prisma.worldMap.findUnique({
        where: { id: mapId },
        include: { terrain: true, markers: { orderBy: { sortOrder: 'asc' } } },
    });

    if (!map) throw new Error(`map ${mapId} not found`);

    return { prisma, map };
}

async function backup(argv: string[], apply: boolean) {
    const mapId = need(flag(argv, '--map'), '--map');

    const { map } = await loadMap(mapId);

    const art: TerrainArtRow | null = map.terrain
        ? {
              scene: map.terrain.scene as TerrainArtRow['scene'],
              sceneVersion: map.terrain.sceneVersion,
              bakedUrl: map.terrain.bakedUrl,
              bakedSceneVersion: map.terrain.bakedSceneVersion,
              animUrl: map.terrain.animUrl,
          }
        : null;

    const urls = filesToBackup(map, art);

    const now = new Date();

    const dir =
        flag(argv, '--out') ?? join(BACKUP_ROOT, backupDirName(mapId, now));

    console.log(
        `map ${map.name} · terrain_art ${art ? `v${art.sceneVersion}` : 'none'} · markers ${map.markers.length} · files ${urls.length}`
    );
    urls.forEach((u) => console.log(`  ${u}`));
    console.log(`out: ${dir}`);

    if (!apply) return console.log('dry run — pass --apply to download and write the manifest');

    await mkdir(dirname(dir), { recursive: true });

    await mkdir(dir).catch((e: NodeJS.ErrnoException) => {
        throw e.code === 'EEXIST' ? new Error(`backup dir already exists, refusing to overwrite: ${dir}`) : e;
    });

    await mkdir(join(dir, 'files'));

    const files: BackupManifest['files'] = [];

    for (const url of urls) {
        const res = await fetch(url);

        if (!res.ok) throw new Error(`download failed ${res.status}: ${url}`);

        const buf = Buffer.from(await res.arrayBuffer());

        const path = join('files', localName(url));

        await writeFile(join(dir, path), buf);

        files.push({ url, path, sha256: sha256(buf) });
    }

    const manifest: BackupManifest = {
        mapId,
        campaignId: map.campaignId,
        takenAt: now.toISOString(),
        worldMap: {
            imageUrl: map.imageUrl,
            width: map.width,
            height: map.height,
        },
        terrainArt: art,
        markers: JSON.parse(JSON.stringify(map.markers)),
        files,
    };

    await writeFile(
        join(dir, 'manifest.json'),
        JSON.stringify(manifest, null, 2)
    );

    console.log(`manifest written: ${join(dir, 'manifest.json')}`);
}

async function latestManifest(mapId: string): Promise<string | null> {
    const dirs = await readdir(BACKUP_ROOT).catch(() => [] as string[]);

    const mine = dirs.filter((d) => d.startsWith(`${mapId}-`)).sort();

    const last = mine.at(-1);

    return last ? join(BACKUP_ROOT, last, 'manifest.json') : null;
}

async function verifiedManifest(path: string): Promise<BackupManifest> {
    const manifest = JSON.parse(await readFile(path, 'utf8')) as BackupManifest;

    for (const f of manifest.files) {
        const buf = await readFile(join(path, '..', f.path));

        if (sha256(buf) !== f.sha256) throw new Error(`sha256 mismatch: ${f.path}`);
    }

    return manifest;
}

async function protect(argv: string[], apply: boolean) {
    const mapId = need(flag(argv, '--map'), '--map');

    const path = flag(argv, '--manifest') ?? (await latestManifest(mapId));

    if (!path) throw new Error('no manifest for this map: run backup --apply first');

    const manifest = await verifiedManifest(path);

    if (!isFreshManifest(manifest, mapId, new Date()))
        throw new Error(`manifest is stale or for another map: ${path}`);

    const { prisma, map } = await loadMap(mapId);

    const plan = protectPlan(map, crypto.randomUUID().replaceAll('-', ''));

    console.log(`copy ${plan.copyFrom} -> ${plan.copyTo}`);
    console.log(`local world_maps.imageUrl -> ${plan.setImageUrl}`);

    if (!apply) return console.log('dry run — pass --apply --allow-remote');

    requireRemote(argv);

    const copied = await copyStorageObject(
        WORLD_MAPS_BUCKET,
        plan.copyFrom,
        plan.copyTo
    );

    if (!copied.ok) throw new Error(`copy failed: ${copied.message}`);

    await prisma.worldMap.update({
        where: { id: mapId },
        data: { imageUrl: plan.setImageUrl },
    });

    console.log('protected');
}

async function exists(url: string) {
    const res = await fetch(url, { method: 'HEAD' });

    return res.ok;
}

async function restore(argv: string[], apply: boolean) {
    const manifest = await verifiedManifest(
        need(flag(argv, '--manifest'), '--manifest')
    );

    const { prisma, map } = await loadMap(manifest.mapId);

    const original = manifest.worldMap.imageUrl;

    const plan = restorePlan(
        manifest,
        {
            worldMap: {
                imageUrl: map.imageUrl,
                width: map.width,
                height: map.height,
            },
            hasTerrainArt: !!map.terrain,
            missingUrls: (await exists(original)) ? [] : [original],
        },
        crypto.randomUUID().replaceAll('-', '')
    );

    console.log(JSON.stringify(plan, null, 2));

    if (!apply) return console.log('dry run — pass --apply --allow-remote');

    if (plan.reupload.length || plan.copy) requireRemote(argv);

    if (plan.reupload.length) {
        const file = manifest.files.find((f) => f.url === original);

        const objectPath = bucketObjectPath(original, WORLD_MAPS_BUCKET);

        if (!file || !objectPath) throw new Error('original not in manifest');

        const body = await readFile(
            join(need(flag(argv, '--manifest'), '--manifest'), '..', file.path)
        );

        const { error } = await createAdminClient()
            .storage.from(WORLD_MAPS_BUCKET)
            .upload(objectPath, body, { upsert: false });

        if (error) throw new Error(`reupload failed: ${error.message}`);
    }

    if (plan.copy) {
        const copied = await copyStorageObject(
            WORLD_MAPS_BUCKET,
            plan.copy.copyFrom,
            plan.copy.copyTo
        );

        if (!copied.ok) throw new Error(`copy failed: ${copied.message}`);
    }

    await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        if (plan.deleteTerrainArt)
            await tx.terrainArt.deleteMany({ where: { worldMapId: map.id } });

        if (plan.setWorldMap)
            await tx.worldMap.update({
                where: { id: map.id },
                data: plan.setWorldMap,
            });
    });

    console.log('restored');
}

function requireRemote(argv: string[]) {
    if (!argv.includes('--allow-remote'))
        throw new Error('storage is shared with prod: add --allow-remote');
}

async function main() {
    const [cmd, ...argv] = process.argv.slice(2);

    const apply = argv.includes('--apply');

    const remoteDb = argv.includes('--allow-remote-db');

    const host = (() => {
        try {
            return assertSeedTarget(process.env.DATABASE_URL, remoteDb);
        } catch {
            throw new Error('DATABASE_URL is not local: add --allow-remote-db if this is intended (--allow-remote is for Storage)');
        }
    })();

    console.log(`DB: ${host} · ${cmd} · ${apply ? 'APPLY' : 'dry run'}`);

    const handler = { backup, protect, restore }[cmd as 'backup'];

    if (!handler) throw new Error('usage: backup|protect|restore ...');

    await handler(argv, apply);

    const { prisma } = await import('@/lib/db');

    await prisma.$disconnect();
}

main().catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
});
