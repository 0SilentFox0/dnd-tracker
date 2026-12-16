#!/usr/bin/env tsx
/**
 * Idempotent Stripe setup: products, prices (by lookup_key) and the Customer Portal configuration.
 *   pnpm exec tsx --env-file=.env.local --tsconfig tsconfig.scripts.json scripts/billing/setup-stripe.ts
 * Prints the portal configuration id; set it as STRIPE_PORTAL_CONFIGURATION to use it instead of the dashboard default.
 */
import Stripe from 'stripe';

import {
    BILLING_INTERVALS,
    PAID_PLAN_IDS,
    type PaidPlanId,
    PLAN_PRICES,
    priceLookupKey,
} from '@/lib/constants/plans';

const PRODUCT_NAMES: Record<PaidPlanId, string> = {
    hero: 'Critnest Hero',
    legend: 'Critnest Legend',
};

const PORTAL_MARKER = 'critnest-billing';

const key = process.env.STRIPE_SECRET_KEY;

if (!key) throw new Error('STRIPE_SECRET_KEY is not set');

const stripe = new Stripe(key);

async function ensureProduct(plan: PaidPlanId): Promise<Stripe.Product> {
    for await (const product of stripe.products.list({ active: true })) {
        if (product.metadata.planId === plan) return product;
    }

    return stripe.products.create({
        name: PRODUCT_NAMES[plan],
        metadata: { planId: plan },
    });
}

async function ensurePrice(
    product: Stripe.Product,
    plan: PaidPlanId,
    interval: (typeof BILLING_INTERVALS)[number]
): Promise<Stripe.Price> {
    const lookupKey = priceLookupKey(plan, interval);

    const amount = PLAN_PRICES[plan][interval];

    const existing = (
        await stripe.prices.list({ lookup_keys: [lookupKey], active: true })
    ).data[0];

    if (existing) {
        if (existing.unit_amount !== amount.eur)
            console.warn(
                `${lookupKey}: price ${existing.id} has ${existing.unit_amount}, expected ${amount.eur}; create a new price and move the lookup_key (transfer_lookup_key) manually`
            );

        return existing;
    }

    return stripe.prices.create({
        product: product.id,
        currency: 'eur',
        unit_amount: amount.eur,
        tax_behavior: 'inclusive',
        currency_options: {
            usd: { unit_amount: amount.usd, tax_behavior: 'inclusive' },
        },
        recurring: { interval },
        lookup_key: lookupKey,
    });
}

async function ensurePortal(
    products: { product: string; prices: string[] }[]
): Promise<string> {
    const params = {
        business_profile: { headline: 'Critnest subscription' },
        metadata: { managedBy: PORTAL_MARKER },
        features: {
            customer_update: {
                enabled: true,
                allowed_updates: ['email', 'address', 'tax_id'],
            },
            invoice_history: { enabled: true },
            payment_method_update: { enabled: true },
            subscription_cancel: {
                enabled: true,
                mode: 'at_period_end',
            },
            subscription_update: {
                enabled: true,
                default_allowed_updates: ['price'],
                proration_behavior: 'create_prorations',
                products,
            },
        },
    } satisfies Stripe.BillingPortal.ConfigurationCreateParams;

    for await (const config of stripe.billingPortal.configurations.list({
        active: true,
    })) {
        if (config.metadata?.managedBy !== PORTAL_MARKER) continue;

        await stripe.billingPortal.configurations.update(config.id, params);

        return config.id;
    }

    return (await stripe.billingPortal.configurations.create(params)).id;
}

async function main() {
    const portalProducts: { product: string; prices: string[] }[] = [];

    for (const plan of PAID_PLAN_IDS) {
        const product = await ensureProduct(plan);

        const prices: string[] = [];

        for (const interval of BILLING_INTERVALS) {
            const price = await ensurePrice(product, plan, interval);

            prices.push(price.id);

            console.log(`${priceLookupKey(plan, interval)} -> ${price.id}`);
        }

        portalProducts.push({ product: product.id, prices });
    }

    console.log(`STRIPE_PORTAL_CONFIGURATION=${await ensurePortal(portalProducts)}`);
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
