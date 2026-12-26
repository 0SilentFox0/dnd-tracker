import type { Prisma } from '@prisma/client';

import { createMap } from './create';
import { type OwnedBattleMap, tileLayersFromRows } from './shared';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import type { BattleMapInput } from '@/lib/schemas/maps/battle-maps';
import { backgroundOf } from '@/lib/server/battle-maps/background-cleanup';
import {
    copiedHeader,
    copiedTerrain,
    copyMapFiles,
    terrainFilesOf,
} from '@/lib/server/battle-maps/map-files';
import { ContentError } from '@/lib/server/content/errors';
import type { BattleMapBrief } from '@/types/maps/battle-map';

/** The clone shares the background, which is only deleted when no map uses it, and gets its own terrain files. */
export async function cloneMap(
    map: OwnedBattleMap,
    name?: string
): Promise<BattleMapBrief> {
    const [rows, art, terrain] = await Promise.all([
        prisma.battleMapChunk.findMany({
            where: { mapId: map.id },
            select: { cx: true, cy: true, tileLayers: true },
        }),
        prisma.battleMapArt.findUnique({ where: { mapId: map.id } }),
        prisma.terrainArt.findUnique({ where: { battleMapId: map.id } }),
    ]);

    const files = await copyMapFiles(
        map.campaignId,
        map.campaignId,
        terrainFilesOf(map.map, terrain)
    );

    if (!files) throw new ContentError(API_ERRORS.INTERNAL, 503);

    try {
        return await createMap(
            map.campaignId,
            {
                name: name ?? `${map.name} (copy)`.slice(0, 80),
                map: copiedHeader(map.map, files) as BattleMapInput['map'],
                walls: map.walls,
                bars: map.bars,
            },
            tileLayersFromRows(rows),
            {
                art: art
                    ? {
                          scene: art.scene as Prisma.InputJsonValue,
                          sceneVersion: 1,
                          bakedUrl: art.bakedUrl,
                          bakedAt: art.bakedUrl ? new Date() : null,
                          bakedSceneVersion: art.bakedUrl ? 1 : null,
                      }
                    : undefined,
                terrain: terrain
                    ? copiedTerrain(terrain, backgroundOf(map.map), files)
                    : undefined,
            }
        );
    } catch (error) {
        await files.discard();

        throw error;
    }
}
