import type { Prisma } from '@prisma/client';

import { createMap } from './create';
import { type OwnedBattleMap, tileLayersFromRows } from './shared';

import { prisma } from '@/lib/db';
import type { BattleMapInput } from '@/lib/schemas/battle-maps';
import type { BattleMapBrief } from '@/types/battle-map';

export async function cloneMap(
    map: OwnedBattleMap,
    name?: string
): Promise<BattleMapBrief> {
    const [rows, art] = await Promise.all([
        prisma.battleMapChunk.findMany({
            where: { mapId: map.id },
            select: { cx: true, cy: true, tileLayers: true },
        }),
        prisma.battleMapArt.findUnique({ where: { mapId: map.id } }),
    ]);

    return createMap(
        map.campaignId,
        {
            name: name ?? `${map.name} (copy)`.slice(0, 80),
            map: map.map as BattleMapInput['map'],
            walls: map.walls,
            bars: map.bars,
        },
        tileLayersFromRows(rows),
        art
            ? {
                  scene: art.scene as Prisma.InputJsonValue,
                  sceneVersion: 1,
                  bakedUrl: art.bakedUrl,
                  bakedAt: art.bakedUrl ? new Date() : null,
                  bakedSceneVersion: art.bakedUrl ? 1 : null,
              }
            : undefined
    );
}
