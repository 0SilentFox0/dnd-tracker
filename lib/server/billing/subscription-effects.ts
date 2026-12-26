import type Stripe from 'stripe';

import 'server-only';
import { ACTIVE_SUBSCRIPTION_STATUSES } from '@/lib/constants/platform/plans';
import { prisma } from '@/lib/db';
import { listCustomerSubscriptions } from '@/lib/server/billing/customer-subscriptions';
import { getStripe, isStripeNotFound } from '@/lib/server/billing/stripe';
import { hashEmail } from '@/lib/utils/admin/email-hash';
import { isLiveStatus } from '@/lib/utils/billing/plan';
import { logger } from '@/lib/utils/common/logger';

/** Stripe calls and writes that must run after the sync transaction commits. */
export type SideEffect =
    | { kind: 'end-trial'; subscriptionId: string }
    | { kind: 'dedupe'; userId: string; customerId: string }
    | { kind: 'orphan'; sub: Stripe.Subscription; claimedUserId: string };

export const customerIdOf = (sub: Stripe.Subscription): string =>
    typeof sub.customer === 'string' ? sub.customer : sub.customer.id;

async function refundLatestInvoice(
    stripe: Stripe,
    subscriptionId: string
): Promise<void> {
    for (let attempt = 1; ; attempt++)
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

            await stripe.refunds.create(
                {
                    payment_intent:
                        typeof intent === 'string' ? intent : intent.id,
                },
                { idempotencyKey: `refund-${subscriptionId}` }
            );

            return;
        } catch (error) {
            if (attempt < 2) continue;

            logger.error(
                '[billing] refunding a duplicate subscription failed',
                {
                    subscriptionId,
                    error: error instanceof Error ? error.message : 'unknown',
                }
            );

            return;
        }
}

/** A second live subscription is always a mistake (double checkout); the older one wins. */
async function cancelDuplicateSubscriptions(
    userId: string,
    customerId: string
): Promise<void> {
    const others = await prisma.subscription.count({
        where: {
            userId,
            status: { in: [...ACTIVE_SUBSCRIPTION_STATUSES] },
        },
    });

    if (others < 2) return;

    const stripe = getStripe();

    const live = (await listCustomerSubscriptions(stripe, customerId))
        .filter((s) => isLiveStatus(s.status))
        .sort((a, b) => a.created - b.created);

    for (const duplicate of live.slice(1)) {
        logger.warn('[billing] cancelling a duplicate subscription', {
            userId,
            subscriptionId: duplicate.id,
        });

        await stripe.subscriptions.cancel(duplicate.id);

        await refundLatestInvoice(stripe, duplicate.id);

        await prisma.subscription.updateMany({
            where: { id: duplicate.id },
            data: { status: 'canceled' },
        });
    }
}

/** Metadata is client-writable, so only an account we deleted ourselves (tombstone by id or email hash) justifies cancelling. */
async function accountWasDeleted(
    userId: string,
    customerId: string
): Promise<boolean> {
    if (
        await prisma.accountDeletion.findFirst({
            where: { userId },
            select: { id: true },
        })
    )
        return true;

    const customer = await getStripe().customers.retrieve(customerId);

    const email = customer.deleted ? null : customer.email;

    const emailHash = email
        ? hashEmail(email, process.env.ADMIN_HASH_SECRET)
        : null;

    if (!emailHash) return false;

    return (
        (await prisma.accountDeletion.findFirst({
            where: { userId: null, emailHash },
            select: { id: true },
        })) !== null
    );
}

/** The account is gone, so nobody can use (or manage) this subscription: stop charging. */
async function cancelOrphanSubscription(
    sub: Stripe.Subscription,
    claimedUserId: string
): Promise<void> {
    if (sub.status === 'canceled' || sub.status === 'incomplete_expired')
        return;

    if (!(await accountWasDeleted(claimedUserId, customerIdOf(sub)))) {
        logger.warn(
            '[billing] subscription of an unknown user has no deletion record, left alone',
            {
                subscriptionId: sub.id,
            }
        );

        return;
    }

    logger.warn('[billing] cancelling a subscription of a deleted user', {
        subscriptionId: sub.id,
    });

    try {
        await getStripe().subscriptions.cancel(sub.id);
    } catch (error) {
        if (!isStripeNotFound(error)) throw error;
    }
}

export async function runSideEffects(
    effects: readonly SideEffect[]
): Promise<void> {
    for (const effect of effects)
        switch (effect.kind) {
            case 'end-trial':
                await getStripe().subscriptions.update(effect.subscriptionId, {
                    trial_end: 'now',
                });
                break;
            case 'dedupe':
                await cancelDuplicateSubscriptions(
                    effect.userId,
                    effect.customerId
                );
                break;
            case 'orphan':
                await cancelOrphanSubscription(
                    effect.sub,
                    effect.claimedUserId
                );
                break;
        }
}
