#!/usr/bin/env tsx
/**
 * Injects repainted Ashan masks and stamps into the LOCAL terrain scene (labels, paths, atlasTone, stampLook stay).
 * Run a fresh `terrain-backup.ts backup --apply` first; the editor Save afterwards re-bakes the image.
 *
 *   pnpm exec tsx --env-file=.env.local --tsconfig tsconfig.scripts.json scripts/maps/ashan-inject.ts --map <id> [--masks <dir>] --patch <scene-patch.json> [--apply]
 */
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import '@/lib/utils/rules/systems/registry';
import { WORLD_MAPS_BUCKET } from '@/lib/constants/campaign/world';
import { createAdminClient } from '@/lib/supabase/admin';
import { assertLocalTarget } from '@/scripts/shared/db-target/local-target';

const flag = (name: string) => {
    const i = process.argv.indexOf(name);

    if (i < 0 || !process.argv[i + 1]) throw new Error(`${name} is required`);

    return process.argv[i + 1];
};

async function main() {
    assertLocalTarget(process.env.DATABASE_URL);

    const mapId = flag('--map');

    const { prisma } = await import('@/lib/db');

    const { getTerrain, saveTerrain } = await import('@/lib/server/terrain/art-service');

    const map = await prisma.worldMap.findUniqueOrThrow({ where: { id: mapId } });

    const rec = await getTerrain({ worldMapId: mapId });

    if (!rec.scene) throw new Error('no terrain scene');

    const patch = JSON.parse(await readFile(flag('--patch'), 'utf8')) as { stamps: unknown[] };

    console.log(`scene v${rec.sceneVersion}: stamps ${rec.scene.stamps.length} -> ${patch.stamps.length}, masks ${rec.scene.masks.length}`);

    if (!process.argv.includes('--apply')) return console.log('dry run — pass --apply');

    const storage = createAdminClient().storage.from(WORLD_MAPS_BUCKET);

    const masks: string[] = process.argv.includes('--masks') ? [] : rec.scene.masks;

    for (let i = 0; process.argv.includes('--masks') && i < 8; i++) {
        const path = `${map.campaignId}/terrain/${randomUUID().replace(/-/g, '')}.png`;

        const body = await readFile(join(flag('--masks'), `m${i}.png`));

        const { error } = await storage.upload(path, body, { contentType: 'image/png' });

        if (error) throw error;

        masks.push(storage.getPublicUrl(path).data.publicUrl);
    }

    const saved = await saveTerrain(
        { worldMapId: mapId },
        {
            scene: { ...rec.scene, stamps: patch.stamps as typeof rec.scene.stamps, masks },
            expectedSceneVersion: rec.sceneVersion,
        }
    );

    console.log(`saved scene v${saved.sceneVersion}`);

    await prisma.$disconnect();
}

main().catch((e) => {
    console.error(e);
    process.exit(1);
});
