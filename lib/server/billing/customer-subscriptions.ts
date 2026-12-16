import type Stripe from 'stripe';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { getStripe } from '@/lib/server/billing/stripe';
import { ContentError } from '@/lib/utils/api/content-error';
import { logger } from '@/lib/utils/common/logger';

const ENDED_STATUSES: readonly string[] = ['canceled', 'incomplete_expired'];

export const isEndedStripeStatus = (status: string): boolean =>
    ENDED_STATUSES.includes(status);

export async function listCustomerSubscriptions(
    stripe: Stripe,
    customerId: string
): Promise<Stripe.Subscription[]> {
    const list = await stripe.subscriptions.list({
        customer: customerId,
        status: 'all',
        limit: 100,
    });

    return list.data;
}

/** Stops billing before an account is deleted; a Stripe failure aborts the deletion. */
export async function cancelUserSubscriptions(userId: string): Promise<void> {
    if (!process.env.STRIPE_SECRET_KEY) return;

    const customer = await prisma.billingCustomer.findUnique({
        where: { userId },
        select: { stripeCustomerId: true },
    });

    if (!customer) return;

    try {
        const stripe = getStripe();

        const subscriptions = await listCustomerSubscriptions(
            stripe,
            customer.stripeCustomerId
        );

        for (const sub of subscriptions) {
            if (isEndedStripeStatus(sub.status)) continue;

            try {
                await stripe.subscriptions.cancel(sub.id);
            } catch (error) {
                if ((error as { statusCode?: number }).statusCode === 404)
                    continue;

                throw error;
            }
        }
    } catch (error) {
        logger.error('[billing] cancelling subscriptions before account deletion failed', {
            userId,
            error: error instanceof Error ? error.message : 'unknown',
        });

        throw new ContentError(API_ERRORS.BILLING_CANCEL_FAILED, 502);
    }
}
