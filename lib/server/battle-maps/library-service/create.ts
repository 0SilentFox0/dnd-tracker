import type { Prisma } from '@prisma/client';

import {
    chunkRowsWithTiles,
    payloadOf,
    type TileSnapshot,
    toBrief,
} from './shared';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { MAP_LIMITS } from '@/lib/constants/map-limits';
import { prisma } from '@/lib/db';
import type { BattleMapInput } from '@/lib/schemas/battle-maps';
import { ContentError } from '@/lib/server/content/errors';
import type { BattleMapBrief } from '@/types/battle-map';

export async function createMap(
    campaignId: string,
    input: BattleMapInput,
    tileLayers: TileSnapshot = {},
    art?: Prisma.BattleMapArtUncheckedCreateWithoutMapInput
): Promise<BattleMapBrief> {
    const { header, chunks, headerJson, payloadJson } = payloadOf(input);

    const row = await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`battle-map-create:${campaignId}`}))`;

        if (
            (await tx.battleMap.count({ where: { campaignId } })) >=
            MAP_LIMITS.maxPerCampaign
        )
            throw new ContentError(
                API_ERRORS.BATTLE_MAP_LIMIT,
                409,
                undefined,
                {
                    max: MAP_LIMITS.maxPerCampaign,
                }
            );

        const created = await tx.battleMap.create({
            data: {
                campaignId,
                name: input.name,
                cols: header.cols,
                rows: header.rows,
                header: headerJson,
                chunks: { create: chunkRowsWithTiles(chunks, tileLayers) },
                versions: {
                    create: {
                        version: 1,
                        payload: {
                            ...payloadJson,
                            tileLayers,
                        } as Prisma.InputJsonObject,
                    },
                },
            },
        });

        if (art)
            await tx.battleMapArt.create({
                data: { ...art, mapId: created.id },
            });

        return created;
    });

    return toBrief(row);
}
