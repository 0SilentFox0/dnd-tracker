import { Prisma } from '@prisma/client';
import type Stripe from 'stripe';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { alertPaymentIssue } from '@/lib/server/billing/payment-alerts';
import { getStripe, getWebhookSecret } from '@/lib/server/billing/stripe';
import { syncSubscriptionById } from '@/lib/server/billing/sync';
import { ContentError } from '@/lib/utils/api/content-error';
import { logger } from '@/lib/utils/common/logger';

export function verifyWebhook(
    rawBody: string,
    signature: string | null
): Stripe.Event {
    const stripe = getStripe();

    const secret = getWebhookSecret();

    if (!signature)
        throw new ContentError(API_ERRORS.BILLING_WEBHOOK_INVALID, 400);

    try {
        return stripe.webhooks.constructEvent(rawBody, signature, secret);
    } catch {
        throw new ContentError(API_ERRORS.BILLING_WEBHOOK_INVALID, 400);
    }
}

const IN_FLIGHT_TTL_MS = 5 * 60_000;

async function dispatch(event: Stripe.Event): Promise<void> {
    switch (event.type) {
        case 'customer.subscription.created':
        case 'customer.subscription.updated':
        case 'customer.subscription.deleted':
            // events arrive out of order, so the stored state is always Stripe's current one
            await syncSubscriptionById(
                event.data.object.id,
                event.data.object,
                { eventCreated: event.created }
            );

            return;
        case 'checkout.session.completed': {
            const { subscription } = event.data.object;

            if (!subscription) return;

            await syncSubscriptionById(
                typeof subscription === 'string'
                    ? subscription
                    : subscription.id,
                undefined,
                { eventCreated: event.created }
            );

            return;
        }
        case 'invoice.payment_failed':
            logger.warn('[billing] payment failed', { eventId: event.id });

            return;
        case 'charge.dispute.created':
        case 'charge.refunded':
            await alertPaymentIssue(event);

            return;
        default:
    }
}

const isUniqueViolation = (error: unknown): boolean =>
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002';

const inFlight = () =>
    new Error('stripe event is being processed by another delivery');

/** true: this delivery owns the event; false: already completed. Throws while another delivery is in flight. */
async function claimEvent(event: Stripe.Event): Promise<boolean> {
    try {
        await prisma.stripeEvent.create({
            data: { id: event.id, type: event.type },
        });

        return true;
    } catch (error) {
        if (!isUniqueViolation(error)) throw error;
    }

    const existing = await prisma.stripeEvent.findUnique({
        where: { id: event.id },
        select: { processedAt: true, completedAt: true },
    });

    if (!existing) return claimEvent(event);

    if (existing.completedAt) return false;

    if (Date.now() - existing.processedAt.getTime() < IN_FLIGHT_TTL_MS)
        throw inFlight();

    // the owner died mid-flight; compare-and-set lets only one retry take it over
    const taken = await prisma.stripeEvent.updateMany({
        where: {
            id: event.id,
            completedAt: null,
            processedAt: existing.processedAt,
        },
        data: { processedAt: new Date() },
    });

    if (!taken.count) throw inFlight();

    return true;
}

/** Returns false for an already processed event. */
export async function handleStripeEvent(event: Stripe.Event): Promise<boolean> {
    if (!(await claimEvent(event))) return false;

    try {
        await dispatch(event);
    } catch (error) {
        // a failed release only delays Stripe's retry until the in-flight TTL
        await prisma.stripeEvent
            .delete({ where: { id: event.id } })
            .catch(() => undefined);

        throw error;
    }

    await prisma.stripeEvent.update({
        where: { id: event.id },
        data: { completedAt: new Date() },
    });

    return true;
}
