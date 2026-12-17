import { type BillingCustomer, Prisma } from '@prisma/client';

import 'server-only';
import { prisma } from '@/lib/db';
import { getStripe } from '@/lib/server/billing/stripe';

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

/** The stored customer is gone or foreign (test ids after a live switch, a Dashboard deletion): bind a fresh one. */
export async function recreateCustomer(
    userId: string,
    email: string | null,
    staleCustomerId: string
): Promise<BillingCustomer> {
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
