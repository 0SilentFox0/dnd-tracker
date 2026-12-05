import { NextResponse } from 'next/server';

import { invalidateAllReference } from '@/lib/cache/tags';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { DemoCopyForbiddenError, resetDemoCopy } from '@/lib/server/demo';
import { requireDM } from '@/lib/utils/api/api-auth';
import { errorResponse } from '@/lib/utils/api/api-response';

export async function resetDemoHandler(campaignId: string) {
    const access = await requireDM(campaignId);

    if (access instanceof NextResponse) return access;

    try {
        await resetDemoCopy({ campaignId, userId: access.userId });
    } catch (error) {
        if (error instanceof DemoCopyForbiddenError)
            return errorResponse(API_ERRORS.NOT_FOUND, 404);

        throw error;
    }

    invalidateAllReference(campaignId);

    return NextResponse.json({ success: true });
}
