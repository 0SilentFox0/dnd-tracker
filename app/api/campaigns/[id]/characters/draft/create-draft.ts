import { NextResponse } from 'next/server';

import '@/lib/server/systems/registry';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { systemServerOf } from '@/lib/server/systems/lookup';
import { requireCampaignAccess } from '@/lib/utils/api/api-auth';
import { errorResponse } from '@/lib/utils/api/response/api-response';

export async function createDraft(
    request: Request,
    campaignId: string
): Promise<NextResponse> {
    const access = await requireCampaignAccess(campaignId);

    if (access instanceof NextResponse) return access;

    const { campaign } = access;

    const drafts = systemServerOf(campaign.rules).drafts;

    return drafts
        ? drafts.create(request, campaign, access)
        : errorResponse(API_ERRORS.SYSTEM_DRAFTS_UNSUPPORTED, 409);
}
