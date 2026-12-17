import type Stripe from 'stripe';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { getStripe, isStripeNotFound } from '@/lib/server/billing/stripe';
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
                if (isStripeNotFound(error)) continue;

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

export interface StripeBinding {
    stripeCustomerId: string;
    openCheckoutSessionId: string | null;
}

export async function loadStripeBinding(
    userId: string
): Promise<StripeBinding | null> {
    if (!process.env.STRIPE_SECRET_KEY) return null;

    return prisma.billingCustomer.findUnique({
        where: { userId },
        select: { stripeCustomerId: true, openCheckoutSessionId: true },
    });
}

/** Best effort after the account is gone: a failure leaves an orphan customer, not a charge (subscriptions are already cancelled). */
export async function purgeStripeCustomer(
    binding: StripeBinding
): Promise<void> {
    try {
        const stripe = getStripe();

        if (binding.openCheckoutSessionId)
            await stripe.checkout.sessions
                .expire(binding.openCheckoutSessionId)
                .catch(() => undefined);

        await stripe.customers.del(binding.stripeCustomerId);
    } catch (error) {
        if (isStripeNotFound(error)) return;

        logger.warn('[billing] deleting the Stripe customer after account deletion failed', {
            error: error instanceof Error ? error.name : 'unknown',
        });
    }
}
