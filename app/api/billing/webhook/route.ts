import { NextResponse } from 'next/server';

import { handleStripeEvent, verifyWebhook } from '@/lib/server/billing/webhook';
import { handleApiError } from '@/lib/utils/api/response/error-handler';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
    try {
        const event = verifyWebhook(
            await req.text(),
            req.headers.get('stripe-signature')
        );

        const processed = await handleStripeEvent(event);

        return NextResponse.json({ received: true, duplicate: !processed });
    } catch (error) {
        return handleApiError(error, { action: 'billing webhook' });
    }
}
