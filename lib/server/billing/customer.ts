import { type BillingCustomer, Prisma } from '@prisma/client';

import 'server-only';
import { ACTIVE_SUBSCRIPTION_STATUSES } from '@/lib/constants/platform/plans';
import { prisma } from '@/lib/db';
import { BillingNotConfiguredError, getStripe } from '@/lib/server/billing/stripe';
import { logger } from '@/lib/utils/common/logger';

export async function ensureCustomer(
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

/** The stored customer is gone (a Dashboard deletion): bind a fresh one. Never with a live subscription: that means a wrong Stripe key, not a missing customer. */
export async function recreateCustomer(
    userId: string,
    email: string | null,
    staleCustomerId: string
): Promise<BillingCustomer> {
    const live = await prisma.subscription.count({
        where: { userId, status: { in: [...ACTIVE_SUBSCRIPTION_STATUSES] } },
    });

    if (live) {
        logger.error('[billing] refusing to replace the Stripe customer of a user with a live subscription, check the Stripe key', {
            userId,
        });

        throw new BillingNotConfiguredError();
    }

    const address =
        email ??
        (
            await prisma.user.findUnique({
                where: { id: userId },
                select: { email: true },
            })
        )?.email ??
        null;

    const customer = await getStripe().customers.create(
        { ...(address && { email: address }), metadata: { userId } },
        { idempotencyKey: `customer-recreate-${userId}-${staleCustomerId}` }
    );

    return prisma.billingCustomer.update({
        where: { userId },
        data: {
            stripeCustomerId: customer.id,
            openCheckoutSessionId: null,
            currency: null,
        },
    });
}
