import Stripe from 'stripe';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { ContentError } from '@/lib/utils/api/content-error';
import { logger } from '@/lib/utils/common/logger';

export class BillingNotConfiguredError extends ContentError {
    constructor() {
        super(API_ERRORS.BILLING_NOT_CONFIGURED, 503);
        this.name = 'BillingNotConfiguredError';
    }
}

// Endpoints taking an id as a param (e.g. billingPortal.sessions.create) answer 400 resource_missing, not 404.
const isMissing = (error: unknown): boolean => {
    const { statusCode, code } = error as { statusCode?: number; code?: string };

    return statusCode === 404 || code === 'resource_missing';
};

/** "a similar object exists in live mode": the key belongs to the other Stripe mode or account, nothing is really gone. */
export const isStripeModeMismatch = (error: unknown): boolean =>
    isMissing(error) &&
    /similar object exists in (live|test) mode/i.test(
        (error as { message?: string }).message ?? ''
    );

/** A mode mismatch is a misconfiguration, never "not found": callers must not recreate or cancel because of it. */
export const isStripeNotFound = (error: unknown): boolean => {
    if (!isMissing(error)) return false;

    if (isStripeModeMismatch(error)) {
        logger.error('[billing] Stripe key and stored ids belong to different modes', {
            message: (error as Error).message,
        });

        return false;
    }

    return true;
};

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
