import type { Prisma } from '@prisma/client';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import type { BattleMapSaveInput } from '@/lib/schemas/battle-maps';
import { removeUnreferencedBackgrounds } from '@/lib/server/battle-maps/background-cleanup';
import { saveMapTx } from '@/lib/server/battle-maps/library-service';
import { ContentError } from '@/lib/server/content/errors';
import { battleBinding } from '@/lib/server/terrain/battle';
import type {
    TerrainBakeInput,
    TerrainBinding,
} from '@/lib/server/terrain/binding';
import { worldBinding } from '@/lib/server/terrain/world';
import { toInputJsonObject } from '@/lib/utils/common/json';
import type { TerrainArtRecord, TerrainScene } from '@/types/terrain';

export type TerrainOwner = { worldMapId: string } | { battleMapId: string };

const EMPTY: TerrainArtRecord = {
    scene: null,
    sceneVersion: 0,
    bakedUrl: null,
    bakedSceneVersion: null,
    animUrl: null,
};

const conflict = () => new ContentError(API_ERRORS.TERRAIN_CONFLICT, 409);

const isWorld = (o: TerrainOwner): o is { worldMapId: string } =>
    'worldMapId' in o;

const bindingOf = (o: TerrainOwner): TerrainBinding =>
    isWorld(o) ? worldBinding : battleBinding;

const mapIdOf = (o: TerrainOwner) =>
    isWorld(o) ? o.worldMapId : o.battleMapId;

const keyOf = (o: TerrainOwner) =>
    isWorld(o)
        ? { worldMapId: o.worldMapId }
        : { battleMapId: o.battleMapId };

const toRecord = (row: {
    scene: unknown;
    sceneVersion: number;
    bakedUrl: string | null;
    bakedSceneVersion: number | null;
    animUrl: string | null;
}): TerrainArtRecord => ({
    scene: row.scene as TerrainScene,
    sceneVersion: row.sceneVersion,
    bakedUrl: row.bakedUrl,
    bakedSceneVersion: row.bakedSceneVersion,
    animUrl: row.animUrl,
});

export async function getTerrain(owner: TerrainOwner): Promise<TerrainArtRecord> {
    const row = await prisma.terrainArt.findFirst({ where: keyOf(owner) });

    return row ? toRecord(row) : EMPTY;
}

interface SaveInput {
    scene: TerrainScene;
    expectedSceneVersion: number;
}

export interface SavedTerrain {
    record: TerrainArtRecord;
    campaignId: string;
    releasedMasks: string[];
}

async function lockOwner(tx: Prisma.TransactionClient, owner: TerrainOwner) {
    const campaignId = await bindingOf(owner).lock(tx, mapIdOf(owner));

    if (!campaignId) throw new ContentError(API_ERRORS.NOT_FOUND, 404);

    return campaignId;
}

export async function saveTerrainTx(
    tx: Prisma.TransactionClient,
    owner: TerrainOwner,
    { scene, expectedSceneVersion }: SaveInput
): Promise<SavedTerrain> {
    const campaignId = await lockOwner(tx, owner);

    const old = await tx.terrainArt.findFirst({ where: keyOf(owner) });

    if (expectedSceneVersion !== (old?.sceneVersion ?? 0)) throw conflict();

    const sceneJson = toInputJsonObject(scene);

    const row = old
        ? await tx.terrainArt.update({
              where: { id: old.id },
              data: {
                  scene: sceneJson,
                  sceneVersion: old.sceneVersion + 1,
                  updatedAt: new Date(),
              },
          })
        : await tx.terrainArt.create({
              data: { ...keyOf(owner), scene: sceneJson, sceneVersion: 1 },
          });

    const kept = new Set(scene.masks);

    const releasedMasks = old
        ? (toRecord(old).scene?.masks ?? []).filter((m) => !kept.has(m))
        : [];

    return { record: toRecord(row), campaignId, releasedMasks };
}

async function cleanupMasks(owner: TerrainOwner, saved: SavedTerrain) {
    if (saved.releasedMasks.length)
        await bindingOf(owner).removeMasks(saved.campaignId, saved.releasedMasks);
}

export async function saveTerrain(
    owner: TerrainOwner,
    input: SaveInput,
    tx?: Prisma.TransactionClient
): Promise<TerrainArtRecord> {
    if (tx) return (await saveTerrainTx(tx, owner, input)).record;

    const saved = await prisma.$transaction((t) =>
        saveTerrainTx(t, owner, input)
    );

    await cleanupMasks(owner, saved);

    return saved.record;
}

export async function saveBattleTerrain(
    mapId: string,
    input: SaveInput & { save: BattleMapSaveInput }
) {
    const owner = { battleMapId: mapId };

    const { saved, brief, released } = await prisma.$transaction(async (tx) => {
        const saved = await saveTerrainTx(tx, owner, input);

        const { brief, released } = await saveMapTx(tx, mapId, input.save);

        return { saved, brief, released };
    });

    await cleanupMasks(owner, saved);
    await removeUnreferencedBackgrounds(released.campaignId, released.urls);

    return { brief, terrain: saved.record };
}

export async function bakeTerrain(
    owner: TerrainOwner,
    input: TerrainBakeInput
): Promise<{ stale: boolean; record: TerrainArtRecord }> {
    const binding = bindingOf(owner);

    const result = await prisma.$transaction(async (tx) => {
        const campaignId = await lockOwner(tx, owner);

        const row = await tx.terrainArt.findFirst({ where: keyOf(owner) });

        if (!row || input.sceneVersion > row.sceneVersion) throw conflict();

        if (input.sceneVersion < row.sceneVersion)
            return {
                stale: true as const,
                record: toRecord(row),
                campaignId,
                unused: [input.bakedUrl, input.animUrl].filter(
                    (u): u is string =>
                        !!u && u !== row.bakedUrl && u !== row.animUrl
                ),
            };

        const releasedImages = await binding.applyBake(
            tx,
            mapIdOf(owner),
            input
        );

        const updated = await tx.terrainArt.update({
            where: { id: row.id },
            data: {
                bakedUrl: input.bakedUrl,
                bakedSceneVersion: input.sceneVersion,
                animUrl: input.animUrl ?? null,
                updatedAt: new Date(),
            },
        });

        return {
            stale: false as const,
            record: toRecord(updated),
            campaignId,
            released: [
                ...releasedImages,
                ...(row.animUrl && row.animUrl !== input.animUrl
                    ? [row.animUrl]
                    : []),
            ].filter((u) => u !== input.bakedUrl),
        };
    });

    if (result.stale) {
        await binding.removeReleasedImages(result.campaignId, result.unused);

        return { stale: true, record: result.record };
    }

    await binding.removeReleasedImages(result.campaignId, result.released);

    binding.announce(result.campaignId, mapIdOf(owner));

    return { stale: false, record: result.record };
}
