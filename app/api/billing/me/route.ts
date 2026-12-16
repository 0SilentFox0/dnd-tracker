import { NextResponse } from 'next/server';

import { getBillingState } from '@/lib/server/billing/state';
import { requireAuth } from '@/lib/utils/api/api-auth';
import { PRIVATE_NO_STORE_HEADERS } from '@/lib/utils/api/cache-headers';
import { handleApiError } from '@/lib/utils/api/error-handler';

export const dynamic = 'force-dynamic';

export async function GET() {
    try {
        const auth = await requireAuth();

        if (auth instanceof NextResponse) return auth;

        return NextResponse.json(await getBillingState(auth.userId), {
            headers: PRIVATE_NO_STORE_HEADERS,
        });
    } catch (error) {
        return handleApiError(error, { action: 'billing me' });
    }
}
