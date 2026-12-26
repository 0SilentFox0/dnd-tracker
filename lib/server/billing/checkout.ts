import type { BillingCustomer } from '@prisma/client';
import type Stripe from 'stripe';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    type BillingInterval,
    type PaidPlanId,
    parsePriceCurrency,
    type PriceCurrency,
    priceLookupKey,
} from '@/lib/constants/platform/plans';
import { prisma } from '@/lib/db';
import { buildCheckoutParams } from '@/lib/server/billing/checkout-params';
import { ensureCustomer, recreateCustomer } from '@/lib/server/billing/customer';
import {
    isEndedStripeStatus,
    listCustomerSubscriptions,
} from '@/lib/server/billing/customer-subscriptions';
import { assertBillingActive } from '@/lib/server/billing/mode';
import {
    BillingNotConfiguredError,
    getStripe,
    isStripeNotFound,
} from '@/lib/server/billing/stripe';
import { trialUsedByDeletedAccount } from '@/lib/server/billing/trial-guard';
import { ContentError } from '@/lib/utils/api/content-error';
import { resolvePlan } from '@/lib/utils/billing/plan';

export interface CheckoutInput {
    userId: string;
    email: string | null;
    plan: PaidPlanId;
    interval: BillingInterval;
    origin: string;
}

/** Verifies the stored customer still exists in this Stripe account, recreating it when not. */
async function liveCustomer(
    stripe: Stripe,
    userId: string,
    email: string | null
): Promise<{ customer: BillingCustomer; currency: PriceCurrency | null }> {
    const customer = await ensureCustomer(userId, email);

    try {
        const remote = await stripe.customers.retrieve(
            customer.stripeCustomerId
        );

        if (!remote.deleted)
            return { customer, currency: parsePriceCurrency(remote.currency) };
    } catch (error) {
        if (!isStripeNotFound(error)) throw error;
    }

    return {
        customer: await recreateCustomer(
            userId,
            email,
            customer.stripeCustomerId
        ),
        currency: null,
    };
}

async function expirePreviousSession(
    stripe: Stripe,
    sessionId: string | null
): Promise<void> {
    if (!sessionId) return;

    // already expired or completed
    await stripe.checkout.sessions.expire(sessionId).catch(() => undefined);
}

export async function createCheckoutSession(
    input: CheckoutInput
): Promise<{ url: string }> {
    const { userId, email, plan, interval, origin } = input;

    await assertBillingActive(userId);

    const stripe = getStripe();

    const subscriptions = await prisma.subscription.findMany({
        where: { userId },
        select: {
            plan: true,
            status: true,
            interval: true,
            currentPeriodStart: true,
            currentPeriodEnd: true,
        },
    });

    if (resolvePlan(subscriptions, new Date()) !== 'free')
        throw new ContentError(API_ERRORS.BILLING_ALREADY_SUBSCRIBED, 409);

    const prices = await stripe.prices.list({
        lookup_keys: [priceLookupKey(plan, interval)],
        active: true,
        limit: 1,
    });

    const price = prices.data[0];

    if (!price) throw new BillingNotConfiguredError();

    const { customer, currency } = await liveCustomer(stripe, userId, email);

    const { stripeCustomerId } = customer;

    const past = await listCustomerSubscriptions(stripe, stripeCustomerId);

    if (past.some((sub) => !isEndedStripeStatus(sub.status)))
        throw new ContentError(API_ERRORS.BILLING_ALREADY_SUBSCRIBED, 409);

    const trialEligible =
        !customer.trialUsed &&
        !past.some((sub) => sub.trial_start) &&
        !(await trialUsedByDeletedAccount(email));

    await expirePreviousSession(stripe, customer.openCheckoutSessionId);

    const session = await stripe.checkout.sessions.create(
        buildCheckoutParams({
            userId,
            customerId: stripeCustomerId,
            priceId: price.id,
            plan,
            currency,
            trialEligible,
            origin,
        })
    );

    await prisma.billingCustomer.update({
        where: { userId },
        data: { openCheckoutSessionId: session.id },
    });

    if (!session.url) throw new BillingNotConfiguredError();

    return { url: session.url };
}
