import type { Prisma } from '@prisma/client';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { BattleStatus } from '@/lib/constants/battle';
import type { RulesVersionSource } from '@/lib/constants/rules-history';
import { applyConversion } from '@/lib/server/campaigns/rules-history/convert/apply';
import type { PreparedConversion } from '@/lib/server/campaigns/rules-history/convert/plan';
import {
    isPaymentLocked,
    type PaymentLockDb,
} from '@/lib/server/campaigns/rules-history/payment-lock';
import { ContentError } from '@/lib/server/content/errors';
import { hashJson } from '@/lib/utils/battle/store/stable-json';
import { safeParseRules } from '@/lib/utils/rules/schema';
import { changedPaths, diffRules } from '@/lib/utils/rules-history/diff';
import { canMergeVersion } from '@/lib/utils/rules-history/merge-window';
import { staleVersions } from '@/lib/utils/rules-history/retention';

export interface RulesWrite {
    campaignId: string;
    /** Raw `campaigns.rules`, read under the campaign lock */
    before: unknown;
    after: Prisma.InputJsonObject;
    authorId: string | null;
    source: RulesVersionSource;
    restoredFrom?: number;
    /** The heroes of a switch of payment, built before the transaction, and what the DM saw */
    conversion?: { prepared: PreparedConversion; expected: string };
}

type Db = PaymentLockDb &
    Pick<
        Prisma.TransactionClient,
        | 'campaign'
        | 'campaignRulesVersion'
        | 'battleScene'
        | 'characterLog'
        | '$executeRaw'
    >;

const content = (rules: unknown) => ({
    rules: rules as Prisma.InputJsonObject,
    rulesHash: hashJson(rules),
    size: Buffer.byteLength(JSON.stringify(rules)),
});

function changedBetween(before: unknown, after: unknown): string[] {
    const old = safeParseRules(before);

    const next = safeParseRules(after);

    return old.ok && next.ok
        ? changedPaths(diffRules(old.rules, next.rules))
        : [];
}

/** The only writer of `campaigns.rules` of an existing campaign; the caller holds the campaign lock. */
export async function writeCampaignRules(
    tx: Db,
    write: RulesWrite,
    now: Date = new Date()
): Promise<void> {
    const { campaignId, before, after, authorId, source, restoredFrom } = write;

    if (hashJson(before) === hashJson(after)) return;

    // with heroes, a new payment is written only together with their reserves
    const heroes = await isPaymentLocked(tx, campaignId, before, after);

    const conversion = heroes ? write.conversion : undefined;

    if (heroes) {
        const battles = await tx.battleScene.count({
            where: { campaignId, status: BattleStatus.ACTIVE },
        });

        if (battles > 0)
            throw new ContentError(API_ERRORS.MAGIC_PAYMENT_IN_BATTLE, 409);

        if (!conversion)
            throw new ContentError(API_ERRORS.MAGIC_PAYMENT_CONFIRM, 409);

        if (hashJson(conversion.prepared.before) !== hashJson(before))
            throw new ContentError(API_ERRORS.MAGIC_CONVERSION_STALE, 409);
    }

    await tx.campaign.update({
        where: { id: campaignId },
        data: { rules: after },
    });

    const last = await tx.campaignRulesVersion.findFirst({
        where: { campaignId },
        orderBy: { number: 'desc' },
        select: {
            number: true,
            rulesHash: true,
            source: true,
            authorId: true,
            createdAt: true,
            changed: true,
        },
    });

    let number = last?.number ?? 0;

    const unrecorded = !last || last.rulesHash !== hashJson(before);

    if (unrecorded)
        await tx.campaignRulesVersion.create({
            data: {
                campaignId,
                number: ++number,
                source: last ? 'external' : 'initial',
                createdAt: now,
                ...content(before),
            },
        });

    const changed = changedBetween(before, after);

    const lastChanged = (last?.changed ?? []) as string[];

    if (
        !unrecorded &&
        canMergeVersion(
            { ...last, changed: lastChanged },
            { source, authorId, changed },
            now
        )
    )
        await tx.campaignRulesVersion.update({
            where: { campaignId_number: { campaignId, number } },
            data: {
                ...content(after),
                changed: [...new Set([...lastChanged, ...changed])],
            },
        });
    else
        await tx.campaignRulesVersion.create({
            data: {
                campaignId,
                number: number + 1,
                source,
                authorId,
                restoredFrom,
                changed,
                createdAt: now,
                ...content(after),
            },
        });

    const rows = await tx.campaignRulesVersion.findMany({
        where: { campaignId },
        orderBy: { number: 'desc' },
        select: { number: true, size: true },
    });

    const stale = staleVersions(rows);

    if (stale.length > 0)
        await tx.campaignRulesVersion.deleteMany({
            where: { campaignId, number: { in: stale } },
        });

    if (conversion)
        await applyConversion(tx, {
            campaignId,
            ...conversion,
            actorUserId: authorId,
        });
}
