import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { BODY_LIMITS } from '@/lib/constants/body-limits';
import { updateCampaignSchema } from '@/lib/schemas';
import {
    deleteCampaign,
    updateCampaignSettings,
} from '@/lib/server/campaigns/action-service';
import { readCampaign } from '@/lib/server/campaigns/read-campaign';
import { sessionDmActor } from '@/lib/utils/api/actor';
import { requireDM } from '@/lib/utils/api/api-auth';
import { errorResponse } from '@/lib/utils/api/api-response';
import { withAccess, withDM } from '@/lib/utils/api/as-dm';
import { handleApiError } from '@/lib/utils/api/error-handler';
import { parseBody } from '@/lib/utils/api/parse-body';

export async function GET(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;

    return withAccess(id, 'fetch campaign', async (accessResult) => {
        const campaign = await readCampaign(id, accessResult.isDM);

        if (!campaign) {
            return errorResponse(API_ERRORS.CAMPAIGN_NOT_FOUND, 404);
        }

        return NextResponse.json(campaign);
    });
}

export async function PATCH(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;

    return withDM(id, 'update campaign', async (accessResult) => {
        const data = await parseBody(updateCampaignSchema, request, undefined, {
            maxBytes: BODY_LIMITS.inlineImage,
        });

        if (data instanceof NextResponse) return data;

        const updatedCampaign = await updateCampaignSettings(
            sessionDmActor(id, accessResult.userId),
            data
        );

        return NextResponse.json(updatedCampaign);
    });
}

export async function DELETE(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;

        const accessResult = await requireDM(id);

        if (accessResult instanceof NextResponse) return accessResult;

        await deleteCampaign(sessionDmActor(id, accessResult.userId));

        return NextResponse.json({ success: true });
    } catch (error) {
        return handleApiError(error, { action: 'delete campaign' });
    }
}
