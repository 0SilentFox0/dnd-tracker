import type Stripe from 'stripe';

import 'server-only';
import {
    ACTIVE_SUBSCRIPTION_STATUSES,
    BILLING_INTERVALS,
    type BillingInterval,
    PAID_PLAN_IDS,
    type PaidPlanId,
    parsePriceLookupKey,
} from '@/lib/constants/plans';
import { prisma } from '@/lib/db';
import { listCustomerSubscriptions } from '@/lib/server/billing/customer-subscriptions';
import { getStripe } from '@/lib/server/billing/stripe';
import { isLiveStatus } from '@/lib/utils/billing/plan';
import { logger } from '@/lib/utils/common/logger';

const asPlan = (value: string | null | undefined): PaidPlanId | null =>
    PAID_PLAN_IDS.find((p) => p === value) ?? null;

const asInterval = (value: string | null | undefined): BillingInterval | null =>
    BILLING_INTERVALS.find((i) => i === value) ?? null;

/** A price replaced by `setup-stripe.ts` loses its lookup_key, so fall back to metadata. */
export function resolvePriceTier(
    price: Stripe.Price
): { plan: PaidPlanId; interval: BillingInterval } | null {
    const byKey = parsePriceLookupKey(price.lookup_key);

    if (byKey) return byKey;

    const plan = asPlan(price.metadata?.planId);

    const interval = asInterval(price.metadata?.interval);

    if (plan && interval) return { plan, interval };

    const product = typeof price.product === 'object' ? price.product : null;

    const productPlan =
        product && !('deleted' in product && product.deleted)
            ? asPlan((product as Stripe.Product).metadata?.planId)
            : null;

    const recurring = asInterval(price.recurring?.interval);

    return productPlan && recurring
        ? { plan: productPlan, interval: recurring }
        : null;
}

const customerIdOf = (sub: Stripe.Subscription): string =>
    typeof sub.customer === 'string' ? sub.customer : sub.customer.id;

async function resolveUserId(sub: Stripe.Subscription): Promise<string | null> {
    const bound = await prisma.billingCustomer.findUnique({
        where: { stripeCustomerId: customerIdOf(sub) },
        select: { userId: true },
    });

    const claimed = sub.metadata?.userId || null;

    if (bound && claimed && bound.userId !== claimed)
        logger.warn('[billing] subscription metadata disagrees with the customer binding', {
            subscriptionId: sub.id,
        });

    return bound?.userId ?? claimed;
}

/** A second live subscription is always a mistake (double checkout); the older one wins. */
async function cancelDuplicateSubscriptions(
    userId: string,
    sub: Stripe.Subscription
): Promise<void> {
    const others = await prisma.subscription.count({
        where: {
            userId,
            id: { not: sub.id },
            status: { in: [...ACTIVE_SUBSCRIPTION_STATUSES] },
        },
    });

    if (!others) return;

    const stripe = getStripe();

    const live = (
        await listCustomerSubscriptions(stripe, customerIdOf(sub))
    )
        .filter((s) => isLiveStatus(s.status))
        .sort((a, b) => a.created - b.created);

    for (const duplicate of live.slice(1)) {
        logger.warn('[billing] cancelling a duplicate subscription', {
            userId,
            subscriptionId: duplicate.id,
        });

        await stripe.subscriptions.cancel(duplicate.id);

        await prisma.subscription.updateMany({
            where: { id: duplicate.id },
            data: { status: 'canceled' },
        });
    }
}

export async function syncSubscription(sub: Stripe.Subscription): Promise<void> {
    const item = sub.items.data[0];

    const tier = item ? resolvePriceTier(item.price) : null;

    if (!item || !tier) {
        logger.warn('[billing] subscription with an unknown price', {
            subscriptionId: sub.id,
            lookupKey: item?.price.lookup_key ?? null,
            priceId: item?.price.id ?? null,
        });

        return;
    }

    const userId = await resolveUserId(sub);

    const user = userId
        ? await prisma.user.findUnique({
              where: { id: userId },
              select: { id: true },
          })
        : null;

    if (!user) {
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
        currentPeriodEnd: new Date(
            Math.min(item.current_period_end, sub.cancel_at ?? Infinity) * 1000
        ),
        // the portal schedules cancellation via cancel_at on newer API versions
        cancelAtPeriodEnd:
            sub.cancel_at_period_end ||
            (sub.cancel_at != null && sub.cancel_at <= item.current_period_end),
    };

    await prisma.subscription.upsert({
        where: { id: sub.id },
        create: { id: sub.id, ...data },
        update: data,
    });

    const customerId = customerIdOf(sub);

    await prisma.billingCustomer.upsert({
        where: { userId: user.id },
        create: {
            userId: user.id,
            stripeCustomerId: customerId,
            trialUsed: !!sub.trial_end,
            currency: sub.currency,
        },
        update: {
            currency: sub.currency,
            ...(sub.trial_end && { trialUsed: true }),
        },
    });

    if (isLiveStatus(sub.status))
        await cancelDuplicateSubscriptions(user.id, sub);
}
