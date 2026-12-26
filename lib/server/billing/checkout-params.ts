import type Stripe from 'stripe';

import {
    type PaidPlanId,
    type PriceCurrency,
    TRIAL_DAYS,
    TRIAL_PLAN,
} from '@/lib/constants/platform/plans';

export interface CheckoutParamsInput {
    userId: string;
    customerId: string;
    priceId: string;
    plan: PaidPlanId;
    /** Only for a customer already locked to one; otherwise Checkout localises via the price's currency_options. */
    currency?: PriceCurrency | null;
    trialEligible: boolean;
    origin: string;
}

/** Managed Payments (Stripe as merchant of record) is on unless `STRIPE_MANAGED_PAYMENTS=false`. */
export const managedPaymentsEnabled = (): boolean =>
    process.env.STRIPE_MANAGED_PAYMENTS?.trim().toLowerCase() !== 'false';

export function buildCheckoutParams(
    input: CheckoutParamsInput
): Stripe.Checkout.SessionCreateParams {
    const { userId, customerId, priceId, plan, currency, trialEligible, origin } =
        input;

    const managed = managedPaymentsEnabled();

    const automaticTax = process.env.STRIPE_AUTOMATIC_TAX === 'true';

    return {
        mode: 'subscription',
        customer: customerId,
        client_reference_id: userId,
        metadata: { userId },
        ...(currency && { currency }),
        line_items: [{ price: priceId, quantity: 1 }],
        subscription_data: {
            metadata: { userId },
            // the trial is a Hero perk: Legend is never free
            ...(trialEligible &&
                plan === TRIAL_PLAN && { trial_period_days: TRIAL_DAYS }),
        },
        success_url: `${origin}/settings/subscription?checkout=success`,
        cancel_url: `${origin}/settings/subscription?checkout=cancel`,
        // Managed Payments forbids automatic_tax and customer_update, Stripe handles tax itself
        ...(managed
            ? { managed_payments: { enabled: true } }
            : {
                  managed_payments: { enabled: false },
                  automatic_tax: { enabled: automaticTax },
                  // Stripe Tax needs the address on an existing customer
                  ...(automaticTax && { customer_update: { address: 'auto' } }),
              }),
    };
}
