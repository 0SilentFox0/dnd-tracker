import { NextResponse } from 'next/server';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import type { Actor } from '@/lib/utils/api/access/actor';
import {
    type CampaignAccessResult,
    membershipAccess,
    requireCampaignAccess,
    requireDM,
} from '@/lib/utils/api/api-auth';
import { errorResponse } from '@/lib/utils/api/response/api-response';

/** Resolve actual membership and rules for actor calls; session paths retain their existing auth. */
export async function operationAccess(
    campaignId: string,
    dmOnly: boolean,
    actor?: Actor
): Promise<CampaignAccessResult | NextResponse> {
    if (!actor) return requireCampaignAccess(campaignId, dmOnly);

    if (actor.campaignId !== campaignId)
        return errorResponse(API_ERRORS.CHARACTER_ACCESS_DENIED, 403);

    return membershipAccess(campaignId, actor.userId, {
        dmOnly,
        denied: API_ERRORS.CHARACTER_ACCESS_DENIED,
    });
}

export function operationDM(campaignId: string, actor?: Actor) {
    return actor
        ? operationAccess(campaignId, true, actor)
        : requireDM(campaignId);
}
