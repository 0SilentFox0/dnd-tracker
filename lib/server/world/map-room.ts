import type { Prisma } from '@prisma/client';

import 'server-only';
import { assertLimit, getCampaignPlan } from '@/lib/server/billing/entitlements';

/** Throws at the plan's map limit; the lock holds other creations back until the transaction ends. */
export async function assertWorldMapRoom(
    tx: Prisma.TransactionClient,
    campaignId: string
): Promise<void> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`world-map-create:${campaignId}`}))`;

    assertLimit(
        await getCampaignPlan(campaignId, tx),
        'worldMaps',
        await tx.worldMap.count({ where: { campaignId } })
    );
}
