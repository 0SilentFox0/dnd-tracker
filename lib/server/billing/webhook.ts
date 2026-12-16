import { Prisma } from '@prisma/client';
import type Stripe from 'stripe';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { getStripe, getWebhookSecret } from '@/lib/server/billing/stripe';
import { syncSubscription } from '@/lib/server/billing/sync';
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

async function dispatch(event: Stripe.Event): Promise<void> {
    switch (event.type) {
        case 'customer.subscription.created':
        case 'customer.subscription.updated':
        case 'customer.subscription.deleted':
            await syncSubscription(event.data.object);

            return;
        case 'checkout.session.completed': {
            const { subscription } = event.data.object;

            if (!subscription) return;

            const sub =
                typeof subscription === 'string'
                    ? await getStripe().subscriptions.retrieve(subscription)
                    : subscription;

            await syncSubscription(sub);

            return;
        }
        case 'invoice.payment_failed':
            logger.warn('[billing] payment failed', { eventId: event.id });

            return;
        default:
    }
}

/** Returns false for an already processed event. */
export async function handleStripeEvent(event: Stripe.Event): Promise<boolean> {
    try {
        await prisma.stripeEvent.create({
            data: { id: event.id, type: event.type },
        });
    } catch (error) {
        if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === 'P2002'
        )
            return false;

        throw error;
    }

    try {
        await dispatch(event);
    } catch (error) {
        // let Stripe's retry reprocess the event
        await prisma.stripeEvent.delete({ where: { id: event.id } });

        throw error;
    }

    return true;
}
