import { NextResponse } from 'next/server';

import { getBillingState } from '@/lib/server/billing/state';
import { withUser } from '@/lib/utils/api/access/with-user';
import { PRIVATE_NO_STORE_HEADERS } from '@/lib/utils/api/response/cache-headers';

export const dynamic = 'force-dynamic';

export function GET() {
    return withUser('billing me', async (userId) => {
        return NextResponse.json(await getBillingState(userId), {
            headers: PRIVATE_NO_STORE_HEADERS,
        });
    });
}
