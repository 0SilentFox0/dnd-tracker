import type { Prisma } from '@prisma/client';

import 'server-only';
import { assertLimit, getCampaignPlan } from '@/lib/server/billing/entitlements';

/** Throws at the plan's deck limit, otherwise gives the place of the next deck. Call it under the campaign row lock (`withCampaignRuntimeWrite`), which keeps the count true until the deck is created. */
export async function assertDeckRoom(
    tx: Prisma.TransactionClient,
    campaignId: string
): Promise<{ sortOrder: number }> {
    const existing = await tx.slideDeck.aggregate({
        where: { campaignId },
        _count: true,
        _max: { sortOrder: true },
    });

    assertLimit(
        await getCampaignPlan(campaignId, tx),
        'decks',
        existing._count
    );

    return { sortOrder: (existing._max.sortOrder ?? -1) + 1 };
}
