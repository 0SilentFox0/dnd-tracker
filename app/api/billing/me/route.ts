import { NextResponse } from 'next/server';

import { getBillingState } from '@/lib/server/billing/state';
import { PRIVATE_NO_STORE_HEADERS } from '@/lib/utils/api/cache-headers';
import { withUser } from '@/lib/utils/api/with-user';

export const dynamic = 'force-dynamic';

export function GET() {
    return withUser('billing me', async (userId) => {
        return NextResponse.json(await getBillingState(userId), {
            headers: PRIVATE_NO_STORE_HEADERS,
        });
    });
}
