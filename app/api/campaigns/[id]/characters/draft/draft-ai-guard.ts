import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { CampaignRole, isDemoCopy } from '@/lib/constants/campaigns';
import type { PlanFeature } from '@/lib/constants/plans';
import {
    assertFeature,
    getCampaignPlan,
} from '@/lib/server/billing/entitlements';
import { countActiveCharactersOf } from '@/lib/server/characters/draft-store';
import { requireCampaignAccess } from '@/lib/utils/api/api-auth';
import { errorResponse } from '@/lib/utils/api/api-response';
import {
    AI_PLAYER_RATE_LIMIT,
    checkRateLimit,
    rateLimitResponse,
} from '@/lib/utils/api/rate-limit';
import type { Ruleset } from '@/lib/utils/rules/schema';

/** DM or a player without an active character, on a DM plan with the feature; rate limit lives in `limitDraftAi`. */
export async function guardDraftAi(
    campaignId: string,
    feature: PlanFeature = 'aiAssistant'
): Promise<NextResponse | { userId: string; rules: Ruleset }> {
    const access = await requireCampaignAccess(campaignId);

    if (access instanceof NextResponse) return access;

    if (isDemoCopy(access.campaign))
        return errorResponse(API_ERRORS.DEMO_FEATURE_DISABLED, 403);

    if (!access.isDM) {
        const role = access.campaign.members.find(
            (m) => m.userId === access.userId
        )?.role;

        const hasActive = await countActiveCharactersOf(
            campaignId,
            access.userId
        );

        if (role !== CampaignRole.PLAYER || hasActive > 0)
            return errorResponse(API_ERRORS.FORBIDDEN, 403);
    }

    const plan = await getCampaignPlan(campaignId);

    assertFeature(plan, 'aiAssistant');

    if (feature !== 'aiAssistant') assertFeature(plan, feature);

    return { userId: access.userId, rules: access.campaign.rules };
}

export async function limitDraftAi(
    campaignId: string,
    userId: string,
    scope: string
): Promise<NextResponse | null> {
    const limit = await checkRateLimit({
        userId,
        scope,
        battleId: campaignId,
        ...AI_PLAYER_RATE_LIMIT,
        memoryFallback: true,
    });

    return limit.allowed ? null : rateLimitResponse(limit);
}
