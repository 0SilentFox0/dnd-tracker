import type { Prisma } from '@prisma/client';

import {
    chunkRowsWithTiles,
    payloadOf,
    type TileSnapshot,
    toBrief,
} from './shared';

import { prisma } from '@/lib/db';
import type { BattleMapInput } from '@/lib/schemas/maps/battle-maps';
import { assertLimit, getCampaignPlan } from '@/lib/server/billing/entitlements';
import type { BattleMapBrief } from '@/types/maps/battle-map';

export async function createMap(
    campaignId: string,
    input: BattleMapInput,
    tileLayers: TileSnapshot = {},
    {
        art,
        terrain,
    }: {
        art?: Prisma.BattleMapArtUncheckedCreateWithoutMapInput;
        terrain?: Prisma.TerrainArtUncheckedCreateWithoutBattleMapInput;
    } = {}
): Promise<BattleMapBrief> {
    const { header, chunks, headerJson, payloadJson } = payloadOf(input);

    const plan = await getCampaignPlan(campaignId);

    const row = await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`battle-map-create:${campaignId}`}))`;

        assertLimit(
            plan,
            'battleMaps',
            await tx.battleMap.count({ where: { campaignId } })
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

        if (terrain)
            await tx.terrainArt.create({
                data: { ...terrain, battleMapId: created.id },
            });

        return created;
    });

    return toBrief(row);
}
