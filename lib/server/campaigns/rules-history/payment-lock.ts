import type { Prisma } from '@prisma/client';

import 'server-only';
import { lockCampaignRow } from '@/lib/server/campaigns/lock';
import { paymentChanged } from '@/lib/utils/rules/magic-layers/payment-lock';

export type PaymentLockDb = Pick<
    Prisma.TransactionClient,
    'character' | '$queryRaw'
>;

/**
 * A full row lock conflicts with the key share a new character takes on its campaign,
 * so a hero created at the same time is either counted or waits for the commit.
 */
export async function isPaymentLocked(
    tx: PaymentLockDb,
    campaignId: string,
    before: unknown,
    after: unknown
): Promise<boolean> {
    if (!paymentChanged(before, after)) return false;

    await lockCampaignRow(tx, campaignId, 'update');

    return (await tx.character.count({ where: { campaignId } })) > 0;
}
