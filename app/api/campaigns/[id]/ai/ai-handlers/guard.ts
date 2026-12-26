import { NextResponse } from 'next/server';

import { isAiConfigured } from '@/lib/ai/provider/crypto';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { assertFeature, getCampaignPlan } from '@/lib/server/billing/entitlements';
import { requireNonDemoDM } from '@/lib/utils/api/access/require-non-demo-dm';
import { errorResponse } from '@/lib/utils/api/response/api-response';

export async function aiGuard(campaignId: string) {
    if (!isAiConfigured())
        return errorResponse(API_ERRORS.AI_NOT_CONFIGURED, 503);

    const access = await requireNonDemoDM(campaignId);

    if (!(access instanceof NextResponse))
        assertFeature(await getCampaignPlan(campaignId), 'aiAssistant');

    return access;
}
