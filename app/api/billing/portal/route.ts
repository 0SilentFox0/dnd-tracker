import { NextResponse } from 'next/server';

import { billingOrigin } from '@/lib/server/billing/origin';
import { createPortalSession } from '@/lib/server/billing/portal';
import { withUser } from '@/lib/utils/api/access/with-user';

export const dynamic = 'force-dynamic';

export function POST(req: Request) {
    return withUser('billing portal', async (userId) => {
        return NextResponse.json(
            await createPortalSession(userId, billingOrigin(req))
        );
    });
}
