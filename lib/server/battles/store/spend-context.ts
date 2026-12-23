import type { Prisma } from '@prisma/client';

import { lockCampaignArtifacts } from '@/lib/server/artifacts/lock';

export type SpendTx = Pick<
    Prisma.TransactionClient,
    'characterInventory' | 'inventoryLog' | 'campaign' | '$executeRaw'
>;

export async function loadSpendContext(
    tx: SpendTx,
    campaignId: string,
    characterIds: string[]
) {
    await lockCampaignArtifacts(tx as Prisma.TransactionClient, campaignId);

    const [campaign, inventories] = await Promise.all([
        tx.campaign.findUnique({
            where: { id: campaignId },
            select: { dmUserId: true },
        }),
        tx.characterInventory.findMany({
            where: { characterId: { in: characterIds }, character: { campaignId } },
            select: {
                characterId: true,
                items: true,
                gold: true,
                silver: true,
                copper: true,
            },
        }),
    ]);

    return {
        campaign,
        inventoryOf: new Map(inventories.map((i) => [i.characterId, i])),
    };
}
