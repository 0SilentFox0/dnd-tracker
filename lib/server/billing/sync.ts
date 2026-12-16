import type Stripe from 'stripe';

import 'server-only';
import { parsePriceLookupKey } from '@/lib/constants/plans';
import { prisma } from '@/lib/db';
import { logger } from '@/lib/utils/common/logger';

const customerIdOf = (sub: Stripe.Subscription): string =>
    typeof sub.customer === 'string' ? sub.customer : sub.customer.id;

async function resolveUserId(sub: Stripe.Subscription): Promise<string | null> {
    if (sub.metadata?.userId) return sub.metadata.userId;

    const customer = await prisma.billingCustomer.findUnique({
        where: { stripeCustomerId: customerIdOf(sub) },
        select: { userId: true },
    });

    return customer?.userId ?? null;
}

export async function syncSubscription(sub: Stripe.Subscription): Promise<void> {
    const item = sub.items.data[0];

    const tier = parsePriceLookupKey(item?.price.lookup_key);

    if (!item || !tier) {
        logger.warn('[billing] subscription with an unknown price', {
            subscriptionId: sub.id,
            lookupKey: item?.price.lookup_key ?? null,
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

    const data = {
        userId: user.id,
        plan: tier.plan,
        interval: tier.interval,
        status: sub.status,
        currentPeriodEnd: new Date(item.current_period_end * 1000),
        cancelAtPeriodEnd: sub.cancel_at_period_end,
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
        },
        update: sub.trial_end ? { trialUsed: true } : {},
    });
}
