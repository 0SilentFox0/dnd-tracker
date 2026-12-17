import { NextResponse } from 'next/server';

import { billingOrigin } from '@/lib/server/billing/origin';
import { createPortalSession } from '@/lib/server/billing/portal';
import { requireAuth } from '@/lib/utils/api/api-auth';
import { handleApiError } from '@/lib/utils/api/error-handler';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
    try {
        const auth = await requireAuth();

        if (auth instanceof NextResponse) return auth;

        return NextResponse.json(
            await createPortalSession(auth.userId, billingOrigin(req))
        );
    } catch (error) {
        return handleApiError(error, { action: 'billing portal' });
    }
}
