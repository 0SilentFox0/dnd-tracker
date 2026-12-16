import Stripe from 'stripe';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { ContentError } from '@/lib/utils/api/content-error';

export class BillingNotConfiguredError extends ContentError {
    constructor() {
        super(API_ERRORS.BILLING_NOT_CONFIGURED, 503);
        this.name = 'BillingNotConfiguredError';
    }
}

export const isStripeNotFound = (error: unknown): boolean =>
    (error as { statusCode?: number }).statusCode === 404;

let client: Stripe | null = null;

export function getStripe(): Stripe {
    const key = process.env.STRIPE_SECRET_KEY;

    if (!key) throw new BillingNotConfiguredError();

    client ??= new Stripe(key);

    return client;
}

export function getWebhookSecret(): string {
    const secret = process.env.STRIPE_WEBHOOK_SECRET;

    if (!secret) throw new BillingNotConfiguredError();

    return secret;
}
