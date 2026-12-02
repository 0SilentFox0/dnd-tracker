import type { Prisma } from '@prisma/client';

import { prisma } from '@/lib/db';
import {
    backgroundOf,
    removeUnreferencedBackgrounds,
} from '@/lib/server/battle-maps/background-cleanup';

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
    let released: { campaignId: string; urls: (string | null)[] } | undefined;

    const result = await prisma.$transaction(async (tx) => {
        await lockMapRow(tx, mapId, 'update');

        if ((await tx.battleScene.count({ where: { mapId } })) > 0)
            return 'in-use';

        const row = await tx.battleMap.findUnique({
            where: { id: mapId },
            select: { campaignId: true, header: true },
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
                ...versions.map((v) =>
                    backgroundOf((v.payload as { header?: unknown }).header)
                ),
            ],
        };

        return 'ok';
    });

    if (result === 'ok' && released)
        await removeUnreferencedBackgrounds(released.campaignId, released.urls);

    return result;
}
