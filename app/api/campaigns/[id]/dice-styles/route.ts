import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { getCampaignDiceStyles } from '@/lib/server/users/dice-style';
import { requireCampaignAccess } from '@/lib/utils/api/api-auth';
import { errorResponse } from '@/lib/utils/api/api-response';
import { PRIVATE_NO_STORE_HEADERS } from '@/lib/utils/api/cache-headers';
import { handleApiError } from '@/lib/utils/api/error-handler';
import type { CampaignRouteContext } from '@/types/api';

export async function GET(_request: Request, { params }: CampaignRouteContext) {
    try {
        const { id } = await params;

        const access = await requireCampaignAccess(id);

        if (access instanceof NextResponse) return access;

        const result = await getCampaignDiceStyles(id);

        if (!result) return errorResponse(API_ERRORS.NOT_FOUND, 404);

        return NextResponse.json(result, { headers: PRIVATE_NO_STORE_HEADERS });
    } catch (error) {
        return handleApiError(error, { action: 'read campaign dice styles' });
    }
}
