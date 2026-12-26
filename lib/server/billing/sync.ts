import type { Prisma } from '@prisma/client';
import type Stripe from 'stripe';

import { customerIdOf, runSideEffects, type SideEffect } from './subscription-effects';

import 'server-only';
import {
    BILLING_INTERVALS,
    type BillingInterval,
    type PaidPlanId,
    parsePriceLookupKey,
} from '@/lib/constants/platform/plans';
import { prisma } from '@/lib/db';
import { isFreshEvent } from '@/lib/server/billing/event-age';
import { getStripe, isStripeNotFound } from '@/lib/server/billing/stripe';
import { isLiveStatus, isPaidPlan } from '@/lib/utils/billing/plan';
import { logger } from '@/lib/utils/common/logger';

type Db = Pick<
    Prisma.TransactionClient,
    'subscription' | 'billingCustomer' | 'user'
>;

export interface SyncOptions {
    /** Stripe event time (unix seconds): an unmapped price keeps failing the delivery only while the event is fresh. */
    eventCreated?: number;
}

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

    const { planId: priceStamp, interval: priceInterval } = price.metadata ?? {};

    if (priceStamp && isPaidPlan(priceStamp) && isBillingInterval(priceInterval))
        return { plan: priceStamp, interval: priceInterval };

    return parsePriceLookupKey(price.lookup_key);
}

export async function retrieveSubscription(
    id: string
): Promise<Stripe.Subscription> {
    return getStripe().subscriptions.retrieve(id, {
        expand: SUBSCRIPTION_EXPAND,
    });
}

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

/** Writes only (plus read-only lookups); Stripe side effects are returned for the caller to run after commit. */
async function planSync(
    sub: Stripe.Subscription,
    db: Db,
    options: SyncOptions
): Promise<SideEffect[]> {
    const { userId, claimed } = await resolveUserId(db, sub);

    const user = userId
        ? await db.user.findUnique({
              where: { id: userId },
              select: { id: true },
          })
        : null;

    if (!user) {
        if (claimed && userId !== null)
            return [{ kind: 'orphan', sub, claimedUserId: userId }];

        logger.warn('[billing] subscription for an unknown user', {
            subscriptionId: sub.id,
        });

        return [];
    }

    const item = sub.items.data[0];

    const tier = item ? await resolveTier(item.price) : null;

    if (!item || !tier) {
        if (isFreshEvent(options.eventCreated)) throw new UnknownPriceError(sub.id);

        logger.error('[billing] subscription price maps to no plan, skipped', {
            subscriptionId: sub.id,
        });

        return [];
    }

    const effects: SideEffect[] = [];

    // the trial is a Hero perk: Legend is never free
    if (sub.status === 'trialing' && tier.plan === 'legend')
        effects.push({ kind: 'end-trial', subscriptionId: sub.id });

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

    const customer = await db.billingCustomer.findUnique({
        where: { userId: user.id },
        select: { currency: true, trialUsed: true },
    });

    const trialUsed = !!sub.trial_end;

    // avoids taking the billing_customers row lock when nothing changes
    if (!customer)
        await db.billingCustomer.upsert({
            where: { userId: user.id },
            create: {
                userId: user.id,
                stripeCustomerId: customerIdOf(sub),
                trialUsed,
                currency: sub.currency,
            },
            update: {
                currency: sub.currency,
                ...(trialUsed && { trialUsed: true }),
            },
        });
    else if (customer.currency !== sub.currency || (trialUsed && !customer.trialUsed))
        await db.billingCustomer.update({
            where: { userId: user.id },
            data: {
                currency: sub.currency,
                ...(trialUsed && { trialUsed: true }),
            },
        });

    if (isLiveStatus(sub.status))
        effects.push({
            kind: 'dedupe',
            userId: user.id,
            customerId: customerIdOf(sub),
        });

    return effects;
}

export async function syncSubscription(
    sub: Stripe.Subscription,
    options: SyncOptions = {}
): Promise<void> {
    await runSideEffects(await planSync(sub, prisma, options));
}

const SYNC_TX = { timeout: 30_000, maxWait: 10_000 };

/**
 * Serialises syncs of one subscription and reads Stripe inside the lock, so the latest state wins
 * whatever order concurrent events arrive in. `fallback` is the event payload, used only when Stripe
 * no longer has the subscription; without it a missing subscription is skipped, never cancelled
 * (a wrong key must not wipe paying users). Stripe side effects run after the transaction commits.
 */
export async function syncSubscriptionById(
    id: string,
    fallback?: Stripe.Subscription,
    options: SyncOptions = {}
): Promise<void> {
    const effects = await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`billing-sub:${id}`}))`;

        let fresh: Stripe.Subscription;

        try {
            fresh = await retrieveSubscription(id);
        } catch (error) {
            if (!isStripeNotFound(error)) throw error;

            if (!fallback) {
                logger.warn('[billing] subscription is missing in Stripe, left as is', {
                    subscriptionId: id,
                });

                return [];
            }

            fresh = fallback;
        }

        return planSync(fresh, tx, options);
    }, SYNC_TX);

    await runSideEffects(effects);
}
