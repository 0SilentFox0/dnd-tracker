import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { resyncSubscriptions } from '@/lib/server/billing/resync';
import { bearerToken } from '@/lib/utils/api/access/bearer';
import { safeEqual } from '@/lib/utils/api/access/safe-equal';
import { errorResponse } from '@/lib/utils/api/response/api-response';
import { handleApiError } from '@/lib/utils/api/response/error-handler';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    const secret = process.env.CRON_SECRET;

    if (!secret) return errorResponse(API_ERRORS.CRON_NOT_CONFIGURED, 503);

    if (!safeEqual(bearerToken(request) ?? '', secret))
        return errorResponse(API_ERRORS.UNAUTHORIZED, 401);

    try {
        return NextResponse.json({ ok: true, ...(await resyncSubscriptions()) });
    } catch (error) {
        return handleApiError(error, { action: 'billing resync' });
    }
}
