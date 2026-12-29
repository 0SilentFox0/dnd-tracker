import type { Prisma } from '@prisma/client';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { ContentError } from '@/lib/server/content/errors';
import { paymentOf } from '@/lib/utils/rules/magic-layers/payment-lock';
import type { Ruleset } from '@/lib/utils/rules/schema';

type Db = Pick<Prisma.TransactionClient, '$queryRaw'>;

/** Reads two keys, not the whole rules: egress */
export async function storedPayment(
    tx: Db,
    campaignId: string
): Promise<string> {
    const [row] = await tx.$queryRaw<
        { payment: unknown; scale: unknown }[]
    >`SELECT rules->'magicLayers'->'payment' AS payment, rules->'magicLayers'->'scale' AS scale FROM campaigns WHERE id = ${campaignId}`;

    return paymentOf({
        magicLayers: { payment: row?.payment, scale: row?.scale },
    });
}

/** 409 MAGIC_POOL_CHANGED when the campaign pays another way than `rules` say; call after the heroes are locked */
export async function assertSamePayment(
    tx: Db,
    campaignId: string,
    rules: Pick<Ruleset, 'magicLayers'>
): Promise<void> {
    if ((await storedPayment(tx, campaignId)) !== paymentOf(rules))
        throw new ContentError(API_ERRORS.MAGIC_POOL_CHANGED, 409);
}
