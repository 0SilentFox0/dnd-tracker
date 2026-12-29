import type { Prisma } from '@prisma/client';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { BattleStatus } from '@/lib/constants/battle';
import type { RulesVersionSource } from '@/lib/constants/rules-history';
import { prisma } from '@/lib/db';
import { findCustomConditionUsage } from '@/lib/server/campaigns/rules/condition-usage';
import { systemBoundContent } from '@/lib/server/campaigns/rules/rules';
import { planConversion } from '@/lib/server/campaigns/rules-history/convert/plan';
import { prepareConversion } from '@/lib/server/campaigns/rules-history/convert/prepare';
import { assertCan } from '@/lib/server/content/access';
import { ContentError } from '@/lib/server/content/errors';
import type { CustomConditionKey } from '@/lib/utils/abilities/schema/kinds';
import type { Actor } from '@/lib/utils/api/access/actor';
import { NEED } from '@/lib/utils/api/access/need';
import { hashJson } from '@/lib/utils/battle/store/stable-json';
import { isConditionUsed } from '@/lib/utils/rules/condition-usage';
import { safeParseRules } from '@/lib/utils/rules/schema';
import { diffRules } from '@/lib/utils/rules-history/diff';
import {
    planRestore,
    vanishingConditions,
} from '@/lib/utils/rules-history/restore-plan';
import type {
    RestorePlan,
    RulesVersionPreview,
    RulesVersionSummary,
} from '@/types/rules-history';

type Db = Pick<
    Prisma.TransactionClient,
    | 'campaign'
    | 'campaignRulesVersion'
    | 'character'
    | 'unit'
    | 'battleScene'
    | '$queryRaw'
>;

const MAX_NUMBER = 2 ** 31 - 1;

const notFound = () =>
    new ContentError(API_ERRORS.RULES_VERSION_NOT_FOUND, 404);

export async function loadCurrentRaw(
    db: Pick<Db, 'campaign'>,
    campaignId: string
): Promise<unknown> {
    const campaign = await db.campaign.findUnique({
        where: { id: campaignId },
        select: { rules: true },
    });

    if (!campaign) throw new ContentError(API_ERRORS.CAMPAIGN_NOT_FOUND, 404);

    return campaign.rules;
}

export async function loadVersion(
    db: Pick<Db, 'campaignRulesVersion'>,
    campaignId: string,
    param: string
): Promise<{ number: number; rules: unknown }> {
    const number = /^[1-9]\d*$/.test(param) ? Number(param) : 0;

    const version =
        number > 0 && number <= MAX_NUMBER
            ? await db.campaignRulesVersion.findUnique({
                  where: { campaignId_number: { campaignId, number } },
                  select: { number: true, rules: true },
              })
            : null;

    if (!version) throw notFound();

    return version;
}

/** The plan with the facts of the campaign it depends on */
export async function planFor(
    db: Db,
    campaignId: string,
    current: unknown,
    target: unknown
): Promise<RestorePlan> {
    const used = new Set<string>();

    // the search for usage is heavy: only for conditions that would vanish
    for (const { key } of vanishingConditions(current, target))
        if (
            isConditionUsed(
                await findCustomConditionUsage(
                    campaignId,
                    key as CustomConditionKey,
                    db
                )
            )
        )
            used.add(key);

    const [bound, battles] = await Promise.all([
        systemBoundContent(db, campaignId),
        db.battleScene.count({
            where: { campaignId, status: BattleStatus.ACTIVE },
        }),
    ]);

    return planRestore({
        current,
        target,
        usedConditions: used,
        facts: { ...bound, inBattle: battles > 0 },
    });
}

export async function listRulesVersions(
    actor: Actor
): Promise<RulesVersionSummary[]> {
    assertCan(actor, NEED.readSession);

    const [current, rows] = await Promise.all([
        loadCurrentRaw(prisma, actor.campaignId),
        prisma.campaignRulesVersion.findMany({
            where: { campaignId: actor.campaignId },
            orderBy: { number: 'desc' },
            select: {
                number: true,
                createdAt: true,
                updatedAt: true,
                source: true,
                restoredFrom: true,
                changed: true,
                rulesHash: true,
                author: {
                    select: { id: true, displayName: true, avatar: true },
                },
            },
        }),
    ]);

    const hash = hashJson(current);

    const currentNumber = rows.find((r) => r.rulesHash === hash)?.number;

    return rows.map(({ rulesHash: _, ...row }) => ({
        ...row,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
        source: row.source as RulesVersionSource,
        changed: row.changed as string[],
        isCurrent: row.number === currentNumber,
    }));
}

async function madeBy(
    campaignId: string,
    version: { number: number; rules: unknown }
) {
    const previous = await prisma.campaignRulesVersion.findUnique({
        where: {
            campaignId_number: { campaignId, number: version.number - 1 },
        },
        select: { rules: true },
    });

    if (!previous) return null;

    const before = safeParseRules(previous.rules);

    const after = safeParseRules(version.rules);

    return before.ok && after.ok
        ? diffRules(before.rules, after.rules)
        : null;
}

export async function readRulesVersion(
    actor: Actor,
    param: string
): Promise<RulesVersionPreview> {
    assertCan(actor, NEED.readSession);

    const { campaignId } = actor;

    const version = await loadVersion(prisma, campaignId, param);

    const current = await loadCurrentRaw(prisma, campaignId);

    const [made, { next, ...restore }] = await Promise.all([
        madeBy(campaignId, version),
        planFor(prisma, campaignId, current, version.rules),
    ]);

    const prepared =
        next && !restore.blocked
            ? await prepareConversion(campaignId, current, next)
            : null;

    return {
        number: version.number,
        made,
        restore,
        conversion: prepared && planConversion(prepared).view,
        same: !!next && hashJson(next) === hashJson(current),
        expected: hashJson(current),
    };
}
