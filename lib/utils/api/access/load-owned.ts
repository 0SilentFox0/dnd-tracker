import type { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { errorResponse } from '@/lib/utils/api/response/api-response';

/** A row of another campaign answers like a missing one, so ids cannot be probed */
export async function loadOwned<T extends { campaignId: string }>(
    query: PromiseLike<T | null>,
    campaignId: string,
    notFoundMessage: string = API_ERRORS.NOT_FOUND
): Promise<T | NextResponse> {
    const item = await query;

    if (!item || item.campaignId !== campaignId)
        return errorResponse(notFoundMessage, 404);

    return item;
}
