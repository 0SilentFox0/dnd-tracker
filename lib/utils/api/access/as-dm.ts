import { NextResponse } from 'next/server';

import {
    type CampaignAccessResult,
    requireCampaignAccess,
    requireDM,
} from '@/lib/utils/api/api-auth';
import { handleApiError } from '@/lib/utils/api/response/error-handler';

export async function withAccess<R extends Response>(
    campaignId: string,
    action: string,
    run: (access: CampaignAccessResult) => Promise<R>,
    dmOnly = false
) {
    try {
        const access = await (dmOnly
            ? requireDM(campaignId)
            : requireCampaignAccess(campaignId, false));

        return access instanceof NextResponse ? access : await run(access);
    } catch (error) {
        return handleApiError(error, { action });
    }
}

export const withDM = <R extends Response>(
    campaignId: string,
    action: string,
    run: (access: CampaignAccessResult) => Promise<R>
) => withAccess(campaignId, action, run, true);
