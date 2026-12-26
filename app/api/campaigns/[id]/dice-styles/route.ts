import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { getCampaignDiceStyles } from '@/lib/server/users/dice-style';
import { withAccess } from '@/lib/utils/api/access/as-dm';
import { errorResponse } from '@/lib/utils/api/response/api-response';
import { PRIVATE_NO_STORE_HEADERS } from '@/lib/utils/api/response/cache-headers';
import type { CampaignRouteContext } from '@/types/api';

export async function GET(_request: Request, { params }: CampaignRouteContext) {
    const { id } = await params;

    return withAccess(id, 'read campaign dice styles', async () => {
        const result = await getCampaignDiceStyles(id);

        if (!result) return errorResponse(API_ERRORS.NOT_FOUND, 404);

        return NextResponse.json(result, { headers: PRIVATE_NO_STORE_HEADERS });
    });
}
