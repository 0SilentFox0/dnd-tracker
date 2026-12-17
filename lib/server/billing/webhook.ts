import { Prisma } from '@prisma/client';
import type Stripe from 'stripe';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import {
    getStripe,
    getWebhookSecret,
    isStripeNotFound,
} from '@/lib/server/billing/stripe';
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

const SUBSCRIPTION_EXPAND = { expand: ['items.data.price.product'] };

/** Events can arrive out of order, so the stored state is always Stripe's current one. */
async function freshSubscription(
    sub: Stripe.Subscription
): Promise<Stripe.Subscription> {
    try {
        return await getStripe().subscriptions.retrieve(sub.id, SUBSCRIPTION_EXPAND);
    } catch (error) {
        if (isStripeNotFound(error)) return sub;

        throw error;
    }
}

async function dispatch(event: Stripe.Event): Promise<void> {
    switch (event.type) {
        case 'customer.subscription.created':
        case 'customer.subscription.updated':
        case 'customer.subscription.deleted':
            await syncSubscription(await freshSubscription(event.data.object));

            return;
        case 'checkout.session.completed': {
            const { subscription } = event.data.object;

            if (!subscription) return;

            const id =
                typeof subscription === 'string'
                    ? subscription
                    : subscription.id;

            await syncSubscription(
                await getStripe().subscriptions.retrieve(
                    id,
                    SUBSCRIPTION_EXPAND
                )
            );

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
