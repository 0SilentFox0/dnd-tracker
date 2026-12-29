import type { Prisma } from '@prisma/client';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { systemBoundContent } from '@/lib/server/campaigns/rules/rules';
import { prepareConversion } from '@/lib/server/campaigns/rules-history/convert/prepare';
import {
    loadCurrentRaw,
    loadVersion,
    planFor,
} from '@/lib/server/campaigns/rules-history/read';
import { writeCampaignRules } from '@/lib/server/campaigns/rules-history/write';
import { assertCan } from '@/lib/server/content/access';
import { ContentError } from '@/lib/server/content/errors';
import { withCampaignContentWrite } from '@/lib/server/content/write';
import type { Actor } from '@/lib/utils/api/access/actor';
import { NEED } from '@/lib/utils/api/access/need';
import { hashJson } from '@/lib/utils/battle/store/stable-json';
import { parseRules } from '@/lib/utils/rules/schema';
import { composition } from '@/lib/utils/rules/systems/catalog';
import type { CampaignRulesView } from '@/types/campaign/campaigns';
import type { RestoreBlock } from '@/types/rules-history';

const BLOCKED: Record<RestoreBlock, [string, number]> = {
    unreadable: [API_ERRORS.RULES_VERSION_UNREADABLE, 422],
    systemLocked: [API_ERRORS.SYSTEM_LOCKED, 409],
    modulesInBattle: [API_ERRORS.SYSTEM_MODULES_IN_BATTLE, 409],
    conditionsLimit: [API_ERRORS.RULES_CONDITIONS_LIMIT, 409],
    paymentInBattle: [API_ERRORS.MAGIC_PAYMENT_IN_BATTLE, 409],
};

/** Heroes are built before the transaction; what changed meanwhile is refused inside it */
async function conversionFor(
    campaignId: string,
    param: string,
    expected: string | undefined
) {
    if (!expected) return undefined;

    const current = await loadCurrentRaw(prisma, campaignId);

    const version = await loadVersion(prisma, campaignId, param);

    const plan = await planFor(prisma, campaignId, current, version.rules);

    if (!plan.next || plan.blocked) return undefined;

    const prepared = await prepareConversion(campaignId, current, plan.next);

    return prepared ? { prepared, expected } : undefined;
}

export async function restoreRulesVersion(
    actor: Actor,
    param: string,
    body: { expected: string; conversion?: string }
): Promise<CampaignRulesView> {
    assertCan(actor, NEED.writeAll);

    const { campaignId, userId } = actor;

    const conversion = await conversionFor(campaignId, param, body.conversion);

    return withCampaignContentWrite(campaignId, async (tx) => {
        const current = await loadCurrentRaw(tx, campaignId);

        const version = await loadVersion(tx, campaignId, param);

        if (hashJson(current) !== body.expected)
            throw new ContentError(API_ERRORS.RULES_CHANGED, 409);

        const plan = await planFor(tx, campaignId, current, version.rules);

        if (plan.blocked) throw new ContentError(...BLOCKED[plan.blocked]);

        const next = plan.next as Prisma.InputJsonObject;

        await writeCampaignRules(tx, {
            campaignId,
            before: current,
            after: next,
            authorId: userId,
            source: 'rollback',
            restoredFrom: version.number,
            conversion,
        });

        const rules = parseRules(next);

        return {
            ...rules,
            ...(await systemBoundContent(tx, campaignId)),
            composition: composition(rules.system),
        };
    });
}
