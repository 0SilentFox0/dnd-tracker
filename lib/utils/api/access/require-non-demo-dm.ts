import type { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { isDemoCopy } from '@/lib/constants/campaign/campaigns';
import { type CampaignAccessResult, requireDM } from '@/lib/utils/api/api-auth';
import { errorResponse } from '@/lib/utils/api/response/api-response';

/** `requireDM` for features a demo copy must not use (AI, API tokens). */
export async function requireNonDemoDM(
    campaignId: string
): Promise<CampaignAccessResult | NextResponse> {
    const access = await requireDM(campaignId);

    if ('campaign' in access && access.campaign && isDemoCopy(access.campaign))
        return errorResponse(API_ERRORS.DEMO_FEATURE_DISABLED, 403);

    return access;
}
