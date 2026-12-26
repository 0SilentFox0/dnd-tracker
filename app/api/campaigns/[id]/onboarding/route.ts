import { NextResponse } from 'next/server';

import { readCampaignOnboarding } from '@/lib/server/onboarding/campaign';
import { withAccess } from '@/lib/utils/api/access/as-dm';
import { PRIVATE_NO_STORE_HEADERS } from '@/lib/utils/api/response/cache-headers';
import type { CampaignRouteContext } from '@/types/api';

export async function GET(_request: Request, { params }: CampaignRouteContext) {
    const { id } = await params;

    return withAccess(id, 'read campaign onboarding', async (access) => {
        return NextResponse.json(
            await readCampaignOnboarding(id, access.userId, access.isDM),
            { headers: PRIVATE_NO_STORE_HEADERS }
        );
    });
}
