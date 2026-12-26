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
    PRICE_CURRENCIES,
    priceLookupKey,
} from '@/lib/constants/platform/plans';

const PRODUCT_NAMES: Record<PaidPlanId, string> = {
    hero: 'Critnest Hero',
    legend: 'Critnest Legend',
};

const PORTAL_MARKER = 'critnest-billing';

const key = process.env.STRIPE_SECRET_KEY;

if (!key) throw new Error('STRIPE_SECRET_KEY is not set');

const stripe = new Stripe(key);

console.log(`Stripe mode: ${key.startsWith('sk_live') || key.startsWith('rk_live') ? 'LIVE' : 'TEST (sandbox)'}`);

// Managed Payments needs an eligible tax code: SaaS, personal use
const TAX_CODE = 'txcd_10103000';

async function ensureProduct(plan: PaidPlanId): Promise<Stripe.Product> {
    // archived legacy products are only tagged (their old subscriptions still resolve a plan), never reused
    for await (const product of stripe.products.list({ active: false }))
        if (product.name === PRODUCT_NAMES[plan] && product.metadata.planId !== plan)
            await stripe.products.update(product.id, { metadata: { planId: plan } });

    for await (const product of stripe.products.list({ active: true })) {
        if (product.metadata.planId !== plan) continue;

        return product.tax_code === TAX_CODE
            ? product
            : stripe.products.update(product.id, { tax_code: TAX_CODE });
    }

    // products made before planId metadata existed are matched by name and tagged
    for await (const product of stripe.products.list({ active: true })) {
        if (product.name !== PRODUCT_NAMES[plan]) continue;

        return stripe.products.update(product.id, {
            tax_code: TAX_CODE,
            metadata: { planId: plan },
        });
    }

    return stripe.products.create({
        name: PRODUCT_NAMES[plan],
        tax_code: TAX_CODE,
        metadata: { planId: plan },
    });
}

const extraCurrencies = PRICE_CURRENCIES.filter((c) => c !== 'eur');

function priceMatches(price: Stripe.Price, amounts: Record<string, number>) {
    return (
        price.currency === 'eur' &&
        price.unit_amount === amounts.eur &&
        price.tax_behavior === 'inclusive' &&
        extraCurrencies.every(
            (c) => price.currency_options?.[c]?.unit_amount === amounts[c]
        )
    );
}

async function ensurePrice(
    product: Stripe.Product,
    plan: PaidPlanId,
    interval: (typeof BILLING_INTERVALS)[number]
): Promise<Stripe.Price> {
    const lookupKey = priceLookupKey(plan, interval);

    const amounts = PLAN_PRICES[plan][interval];

    const existing = (
        await stripe.prices.list({
            lookup_keys: [lookupKey],
            active: true,
            expand: ['data.currency_options'],
        })
    ).data[0];

    const metadata = { planId: plan, interval };

    if (existing && priceMatches(existing, amounts)) {
        const tagged =
            existing.metadata.planId === plan &&
            existing.metadata.interval === interval;

        return tagged
            ? existing
            : stripe.prices.update(existing.id, { metadata });
    }

    if (existing)
        await stripe.prices.update(existing.id, { metadata });

    const created = await stripe.prices.create({
        product: product.id,
        currency: 'eur',
        unit_amount: amounts.eur,
        tax_behavior: 'inclusive',
        currency_options: Object.fromEntries(
            extraCurrencies.map((c) => [
                c,
                { unit_amount: amounts[c], tax_behavior: 'inclusive' },
            ])
        ),
        recurring: { interval },
        lookup_key: lookupKey,
        metadata,
        transfer_lookup_key: true,
    });

    if (existing) await stripe.prices.update(existing.id, { active: false });

    return created;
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
                proration_behavior: 'always_invoice',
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
