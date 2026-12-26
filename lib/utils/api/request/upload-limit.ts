import type { NextResponse } from 'next/server';

import {
    UPLOAD_TICKET_LIMITS,
    type UploadTicketScope,
} from '@/lib/constants/platform/upload-limits';
import {
    checkRateLimit,
    rateLimitResponse,
} from '@/lib/utils/api/request/rate-limit';

/** A signed upload URL writes to Storage without a DB row, so every function that issues one calls this first. */
export async function limitUploadTicket(
    userId: string,
    scope: UploadTicketScope
): Promise<NextResponse | null> {
    const rate = await checkRateLimit({
        userId,
        scope,
        ...UPLOAD_TICKET_LIMITS[scope],
        memoryFallback: true,
    });

    return rate.allowed ? null : rateLimitResponse(rate);
}
