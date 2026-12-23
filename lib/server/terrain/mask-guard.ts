import { Prisma } from '@prisma/client';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { ContentError } from '@/lib/server/content/errors';
import {
    bindingOf,
    isWorld,
    keyOf,
    type TerrainOwner,
} from '@/lib/server/terrain/owner';
import { createAdminClient } from '@/lib/supabase/admin';

export const terrainConflict = () =>
    new ContentError(API_ERRORS.TERRAIN_CONFLICT, 409);

/** Refusal of a save with a mask that is not a fresh upload for this map; the client answers by uploading every mask again. */
export const maskUnknown = () =>
    new ContentError(API_ERRORS.TERRAIN_MASK_UNKNOWN, 422);

interface StoredMasks {
    campaignId: string;
    sceneVersion: number;
    masks: string[];
}

// only the mask list: reading the whole scene twice per save would double the database egress
async function readStoredMasks(owner: TerrainOwner): Promise<StoredMasks | null> {
    const source = isWorld(owner)
        ? Prisma.sql`world_maps m LEFT JOIN terrain_art t ON t.world_map_id = m.id WHERE m.id = ${owner.worldMapId}`
        : Prisma.sql`battle_maps m LEFT JOIN terrain_art t ON t.battle_map_id = m.id WHERE m.id = ${owner.battleMapId}`;

    const [row] = await prisma.$queryRaw<StoredMasks[]>`
        SELECT m."campaignId",
               COALESCE(t.scene_version, 0) AS "sceneVersion",
               COALESCE(t.scene -> 'masks', '[]'::jsonb) AS masks
        FROM ${source}`;

    return row ?? null;
}

async function usedByAnotherMap(
    owner: TerrainOwner,
    campaignId: string,
    urls: string[]
): Promise<boolean> {
    const art = await prisma.terrainArt.findFirst({
        where: {
            ...(isWorld(owner)
                ? { worldMap: { campaignId } }
                : { battleMap: { campaignId } }),
            OR: urls.flatMap((url) => [
                { animUrl: url },
                { bakedUrl: url },
                {
                    scene: { path: ['masks'], array_contains: [url] },
                    NOT: keyOf(owner),
                },
            ]),
        },
        select: { id: true },
    });

    return !!art || bindingOf(owner).showsAny(campaignId, urls);
}

async function allStored(bucket: string, paths: string[]): Promise<boolean> {
    const storage = createAdminClient().storage.from(bucket);

    const found = await Promise.all(paths.map((path) => storage.exists(path)));

    return found.every(({ data }) => data);
}

/**
 * A save keeps masks of the stored scene and adds fresh uploads of its campaign that no other map uses.
 * Runs before the transaction, so storage requests never hold a row lock; the version checked here is checked again under it.
 */
export async function assertKnownMasks(
    owner: TerrainOwner,
    input: { scene: { masks: string[] }; expectedSceneVersion: number }
): Promise<void> {
    const stored = await readStoredMasks(owner);

    if (!stored) throw new ContentError(API_ERRORS.NOT_FOUND, 404);

    if (input.expectedSceneVersion !== stored.sceneVersion)
        throw terrainConflict();

    const added = [...new Set(input.scene.masks)].filter(
        (url) => !stored.masks.includes(url)
    );

    if (added.length === 0) return;

    const { bucket, maskPath } = bindingOf(owner);

    const paths = added.flatMap((url) => maskPath(stored.campaignId, url) ?? []);

    if (
        paths.length < added.length ||
        (await usedByAnotherMap(owner, stored.campaignId, added)) ||
        !(await allStored(bucket, paths))
    )
        throw maskUnknown();
}
