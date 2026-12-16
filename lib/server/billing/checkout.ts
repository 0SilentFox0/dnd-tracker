import { type BillingCustomer, Prisma } from '@prisma/client';
import type Stripe from 'stripe';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    type BillingInterval,
    type PaidPlanId,
    PRICE_CURRENCIES,
    type PriceCurrency,
    priceLookupKey,
} from '@/lib/constants/plans';
import { prisma } from '@/lib/db';
import { buildCheckoutParams } from '@/lib/server/billing/checkout-params';
import {
    isEndedStripeStatus,
    listCustomerSubscriptions,
} from '@/lib/server/billing/customer-subscriptions';
import { assertBillingActive } from '@/lib/server/billing/mode';
import {
    BillingNotConfiguredError,
    getStripe,
} from '@/lib/server/billing/stripe';
import { ContentError } from '@/lib/utils/api/content-error';
import { resolvePlan } from '@/lib/utils/billing/plan';

export interface CheckoutInput {
    userId: string;
    email: string | null;
    plan: PaidPlanId;
    interval: BillingInterval;
    currency: PriceCurrency;
    origin: string;
}

async function ensureCustomer(
    userId: string,
    email: string | null
): Promise<BillingCustomer> {
    const existing = await prisma.billingCustomer.findUnique({
        where: { userId },
    });

    if (existing) return existing;

    const customer = await getStripe().customers.create(
        { ...(email && { email }), metadata: { userId } },
        { idempotencyKey: `customer-create-${userId}` }
    );

    try {
        return await prisma.billingCustomer.create({
            data: { userId, stripeCustomerId: customer.id },
        });
    } catch (error) {
        if (
            !(
                error instanceof Prisma.PrismaClientKnownRequestError &&
                error.code === 'P2002'
            )
        )
            throw error;

        return prisma.billingCustomer.findUniqueOrThrow({ where: { userId } });
    }
}

async function customerCurrency(
    stripe: Stripe,
    stripeCustomerId: string
): Promise<PriceCurrency | null> {
    const customer = await stripe.customers.retrieve(stripeCustomerId);

    if (customer.deleted || !customer.currency) return null;

    return (PRICE_CURRENCIES as readonly string[]).includes(customer.currency)
        ? (customer.currency as PriceCurrency)
        : null;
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
        select: { plan: true, status: true, currentPeriodEnd: true },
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

    const customer = await ensureCustomer(userId, email);

    const { stripeCustomerId } = customer;

    const past = await listCustomerSubscriptions(stripe, stripeCustomerId);

    if (past.some((sub) => !isEndedStripeStatus(sub.status)))
        throw new ContentError(API_ERRORS.BILLING_ALREADY_SUBSCRIBED, 409);

    const trialEligible =
        !customer.trialUsed && !past.some((sub) => sub.trial_start);

    const currency =
        (await customerCurrency(stripe, stripeCustomerId)) ?? input.currency;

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
