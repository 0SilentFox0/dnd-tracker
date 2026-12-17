import type { Prisma } from '@prisma/client';
import type Stripe from 'stripe';

import 'server-only';
import {
    ACTIVE_SUBSCRIPTION_STATUSES,
    BILLING_INTERVALS,
    type BillingInterval,
    type PaidPlanId,
    parsePriceLookupKey,
} from '@/lib/constants/plans';
import { prisma } from '@/lib/db';
import { listCustomerSubscriptions } from '@/lib/server/billing/customer-subscriptions';
import { getStripe, isStripeNotFound } from '@/lib/server/billing/stripe';
import { isLiveStatus, isPaidPlan } from '@/lib/utils/billing/plan';
import { logger } from '@/lib/utils/common/logger';

type Db = Pick<
    Prisma.TransactionClient,
    'subscription' | 'billingCustomer' | 'user'
>;

interface Tier {
    plan: PaidPlanId;
    interval: BillingInterval;
}

export class UnknownPriceError extends Error {
    constructor(subscriptionId: string) {
        super(`subscription ${subscriptionId} has a price that maps to no plan`);
        this.name = 'UnknownPriceError';
    }
}

const SUBSCRIPTION_EXPAND = ['items.data.price.product'];

const isBillingInterval = (value: unknown): value is BillingInterval =>
    (BILLING_INTERVALS as readonly unknown[]).includes(value);

async function productOf(price: Stripe.Price): Promise<Stripe.Product | null> {
    const { product } = price;

    if (!product) return null;

    if (typeof product === 'object')
        return 'deleted' in product && product.deleted ? null : (product as Stripe.Product);

    try {
        return await getStripe().products.retrieve(product);
    } catch (error) {
        if (isStripeNotFound(error)) return null;

        throw error;
    }
}

/** Product metadata survives price replacement (lookup keys do not), so it wins over the key. */
async function resolveTier(price: Stripe.Price): Promise<Tier | null> {
    const planId = (await productOf(price))?.metadata?.planId;

    const interval = price.recurring?.interval;

    if (planId && isPaidPlan(planId) && isBillingInterval(interval))
        return { plan: planId, interval };

    return parsePriceLookupKey(price.lookup_key);
}

export async function retrieveSubscription(
    id: string
): Promise<Stripe.Subscription> {
    return getStripe().subscriptions.retrieve(id, {
        expand: SUBSCRIPTION_EXPAND,
    });
}

const customerIdOf = (sub: Stripe.Subscription): string =>
    typeof sub.customer === 'string' ? sub.customer : sub.customer.id;

interface Claim {
    userId: string | null;
    claimed: boolean;
}

async function resolveUserId(db: Db, sub: Stripe.Subscription): Promise<Claim> {
    const bound = await db.billingCustomer.findUnique({
        where: { stripeCustomerId: customerIdOf(sub) },
        select: { userId: true },
    });

    const claimed = sub.metadata?.userId || null;

    if (bound && claimed && bound.userId !== claimed)
        logger.warn('[billing] subscription metadata disagrees with the customer binding', {
            subscriptionId: sub.id,
        });

    const userId = bound?.userId ?? claimed;

    return { userId, claimed: userId !== null };
}

async function refundLatestInvoice(
    stripe: Stripe,
    subscriptionId: string
): Promise<void> {
    try {
        const [invoice] = (
            await stripe.invoices.list({
                subscription: subscriptionId,
                status: 'paid',
                limit: 1,
            })
        ).data;

        if (!invoice) return;

        const [payment] = (
            await stripe.invoicePayments.list({
                invoice: invoice.id,
                status: 'paid',
                limit: 1,
            })
        ).data;

        const intent = payment?.payment.payment_intent;

        if (!intent) return;

        await stripe.refunds.create({
            payment_intent: typeof intent === 'string' ? intent : intent.id,
        });
    } catch (error) {
        logger.error('[billing] refunding a duplicate subscription failed', {
            subscriptionId,
            error: error instanceof Error ? error.message : 'unknown',
        });
    }
}

/** A second live subscription is always a mistake (double checkout); the older one wins. */
async function cancelDuplicateSubscriptions(
    db: Db,
    userId: string,
    sub: Stripe.Subscription
): Promise<void> {
    const others = await db.subscription.count({
        where: {
            userId,
            id: { not: sub.id },
            status: { in: [...ACTIVE_SUBSCRIPTION_STATUSES] },
        },
    });

    if (!others) return;

    const stripe = getStripe();

    const live = (await listCustomerSubscriptions(stripe, customerIdOf(sub)))
        .filter((s) => isLiveStatus(s.status))
        .sort((a, b) => a.created - b.created);

    for (const duplicate of live.slice(1)) {
        logger.warn('[billing] cancelling a duplicate subscription', {
            userId,
            subscriptionId: duplicate.id,
        });

        await stripe.subscriptions.cancel(duplicate.id);

        await refundLatestInvoice(stripe, duplicate.id);

        await db.subscription.updateMany({
            where: { id: duplicate.id },
            data: { status: 'canceled' },
        });
    }
}

/** The account is gone, so nobody can use (or manage) this subscription: stop charging. */
async function cancelOrphanSubscription(sub: Stripe.Subscription): Promise<void> {
    logger.warn('[billing] cancelling a subscription of an unknown user', {
        subscriptionId: sub.id,
    });

    if (sub.status === 'canceled' || sub.status === 'incomplete_expired') return;

    try {
        await getStripe().subscriptions.cancel(sub.id);
    } catch (error) {
        if (!isStripeNotFound(error)) throw error;
    }
}

export async function syncSubscription(
    sub: Stripe.Subscription,
    db: Db = prisma
): Promise<void> {
    const item = sub.items.data[0];

    const tier = item ? await resolveTier(item.price) : null;

    if (!item || !tier) throw new UnknownPriceError(sub.id);

    const { userId, claimed } = await resolveUserId(db, sub);

    const user = userId
        ? await db.user.findUnique({
              where: { id: userId },
              select: { id: true },
          })
        : null;

    if (!user) {
        if (claimed) await cancelOrphanSubscription(sub);
        else
            logger.warn('[billing] subscription for an unknown user', {
                subscriptionId: sub.id,
            });

        return;
    }

    // the trial is a Hero perk: Legend is never free
    if (sub.status === 'trialing' && tier.plan === 'legend')
        await getStripe().subscriptions.update(sub.id, { trial_end: 'now' });

    const data = {
        userId: user.id,
        plan: tier.plan,
        interval: tier.interval,
        status: sub.status,
        currentPeriodStart: new Date(item.current_period_start * 1000),
        currentPeriodEnd: new Date(
            Math.min(item.current_period_end, sub.cancel_at ?? Infinity) * 1000
        ),
        // the portal schedules cancellation via cancel_at on newer API versions
        cancelAtPeriodEnd:
            sub.cancel_at_period_end ||
            (sub.cancel_at != null && sub.cancel_at <= item.current_period_end),
    };

    await db.subscription.upsert({
        where: { id: sub.id },
        create: { id: sub.id, ...data },
        update: data,
    });

    await db.billingCustomer.upsert({
        where: { userId: user.id },
        create: {
            userId: user.id,
            stripeCustomerId: customerIdOf(sub),
            trialUsed: !!sub.trial_end,
            currency: sub.currency,
        },
        update: {
            currency: sub.currency,
            ...(sub.trial_end && { trialUsed: true }),
        },
    });

    if (isLiveStatus(sub.status))
        await cancelDuplicateSubscriptions(db, user.id, sub);
}

const SYNC_TX = { timeout: 30_000, maxWait: 10_000 };

/**
 * Serialises syncs of one subscription and reads Stripe inside the lock, so the latest state wins
 * whatever order concurrent events arrive in. `fallback` is used when Stripe no longer has the subscription.
 */
export async function syncSubscriptionById(
    id: string,
    fallback?: Stripe.Subscription
): Promise<void> {
    await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`billing-sub:${id}`}))`;

        let fresh: Stripe.Subscription;

        try {
            fresh = await retrieveSubscription(id);
        } catch (error) {
            if (!isStripeNotFound(error)) throw error;

            if (!fallback) {
                await tx.subscription.updateMany({
                    where: { id },
                    data: { status: 'canceled' },
                });

                return;
            }

            fresh = fallback;
        }

        await syncSubscription(fresh, tx);
    }, SYNC_TX);
}
