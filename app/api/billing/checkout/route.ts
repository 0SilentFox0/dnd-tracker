import { NextResponse } from 'next/server';
import { z } from 'zod';

import {
    BILLING_INTERVALS,
    PAID_PLAN_IDS,
} from '@/lib/constants/platform/plans';
import { createCheckoutSession } from '@/lib/server/billing/checkout';
import { billingOrigin } from '@/lib/server/billing/origin';
import { requireAuthUser } from '@/lib/utils/api/api-auth';
import { parseBody } from '@/lib/utils/api/request/parse-body';
import {
    CHECKOUT_RATE_LIMIT,
    checkRateLimit,
    rateLimitResponse,
} from '@/lib/utils/api/request/rate-limit';
import { handleApiError } from '@/lib/utils/api/response/error-handler';

export const dynamic = 'force-dynamic';

const checkoutSchema = z.object({
    plan: z.enum(PAID_PLAN_IDS),
    interval: z.enum(BILLING_INTERVALS),
});

export async function POST(req: Request) {
    try {
        const auth = await requireAuthUser();

        if (auth instanceof NextResponse) return auth;

        const rate = await checkRateLimit({
            userId: auth.userId,
            scope: 'billing-checkout',
            ...CHECKOUT_RATE_LIMIT,
        });

        if (!rate.allowed) return rateLimitResponse(rate);

        const body = await parseBody(checkoutSchema, req);

        if (body instanceof NextResponse) return body;

        const result = await createCheckoutSession({
            ...body,
            userId: auth.userId,
            email: auth.authUser.email ?? null,
            origin: billingOrigin(req),
        });

        return NextResponse.json(result);
    } catch (error) {
        return handleApiError(error, { action: 'billing checkout' });
    }
}
