import type { Prisma } from '@prisma/client';

import type { Released } from './shared';

import { prisma } from '@/lib/db';
import {
    backgroundOf,
    removeUnreferencedBackgrounds,
} from '@/lib/server/battle-maps/background-cleanup';
import { terrainFilesOf } from '@/lib/server/battle-maps/map-files';

/** Row lock serializes against battle creation, which share-locks the map before pinning it. */
export async function lockMapRow(
    tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
    mapId: string,
    mode: 'share' | 'update'
) {
    await (mode === 'share'
        ? tx.$queryRaw`SELECT 1 FROM battle_maps WHERE id = ${mapId} FOR SHARE`
        : tx.$queryRaw`SELECT 1 FROM battle_maps WHERE id = ${mapId} FOR UPDATE`);
}

export async function deleteMap(mapId: string): Promise<'ok' | 'in-use'> {
    let released: Released | undefined;

    const result = await prisma.$transaction(async (tx) => {
        await lockMapRow(tx, mapId, 'update');

        if ((await tx.battleScene.count({ where: { mapId } })) > 0)
            return 'in-use';

        const row = await tx.battleMap.findUnique({
            where: { id: mapId },
            select: {
                campaignId: true,
                header: true,
                art: { select: { bakedUrl: true } },
                terrain: {
                    select: { scene: true, bakedUrl: true, animUrl: true },
                },
            },
        });

        const versions = await tx.battleMapVersion.findMany({
            where: { mapId },
            select: { payload: true },
        });

        await tx.battleMap.delete({ where: { id: mapId } });

        released = {
            campaignId: row?.campaignId ?? '',
            urls: [
                backgroundOf(row?.header),
                row?.art?.bakedUrl,
                row?.terrain?.bakedUrl,
                ...terrainFilesOf(row?.header, row?.terrain),
                ...versions.flatMap((v) => {
                    const { header } = v.payload as { header?: unknown };

                    return [backgroundOf(header), ...terrainFilesOf(header)];
                }),
            ],
        };

        return 'ok';
    });

    if (result === 'ok' && released)
        await removeUnreferencedBackgrounds(released.campaignId, released.urls, {
            sharedCopies: true,
        });

    return result;
}
