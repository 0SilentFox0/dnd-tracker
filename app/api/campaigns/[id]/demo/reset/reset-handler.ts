import { NextResponse } from 'next/server';

import { invalidateAllReference } from '@/lib/cache/tags';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { DemoCopyForbiddenError, resetDemoCopy } from '@/lib/server/demo';
import { checkDemoRateLimit } from '@/lib/server/demo/rate-limit';
import { requireDM } from '@/lib/utils/api/api-auth';
import { rateLimitResponse } from '@/lib/utils/api/request/rate-limit';
import { errorResponse } from '@/lib/utils/api/response/api-response';

export async function resetDemoHandler(campaignId: string) {
    const access = await requireDM(campaignId);

    if (access instanceof NextResponse) return access;

    const limited = await checkDemoRateLimit(access.userId, 'demo-reset');

    if (limited) return rateLimitResponse(limited);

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
