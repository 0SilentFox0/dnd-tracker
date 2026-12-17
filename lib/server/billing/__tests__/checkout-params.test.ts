import { afterEach, describe, expect, it, vi } from 'vitest';

import { buildCheckoutParams } from '../checkout-params';

const input = {
    userId: 'u1',
    customerId: 'cus_1',
    priceId: 'price_1',
    plan: 'hero' as const,
    trialEligible: true,
    origin: 'https://x.test',
};

afterEach(() => vi.unstubAllEnvs());

describe('buildCheckoutParams', () => {
    it('managed payments (default): no tax params, no customer_update', () => {
        vi.stubEnv('STRIPE_AUTOMATIC_TAX', 'true');

        const params = buildCheckoutParams(input);

        expect(params.managed_payments).toEqual({ enabled: true });
        expect(params).not.toHaveProperty('automatic_tax');
        expect(params).not.toHaveProperty('customer_update');
        expect(params).toMatchObject({
            customer: 'cus_1',
            client_reference_id: 'u1',
            currency: 'eur',
            subscription_data: { trial_period_days: 14, metadata: { userId: 'u1' } },
            success_url: 'https://x.test/settings/subscription?checkout=success',
        });
    });

    it('managed payments off: explicit opt-out and tax driven by STRIPE_AUTOMATIC_TAX', () => {
        vi.stubEnv('STRIPE_MANAGED_PAYMENTS', 'false');

        const plain = buildCheckoutParams(input);

        expect(plain.managed_payments).toEqual({ enabled: false });
        expect(plain.automatic_tax).toEqual({ enabled: false });
        expect(plain).not.toHaveProperty('customer_update');

        vi.stubEnv('STRIPE_AUTOMATIC_TAX', 'true');

        const taxed = buildCheckoutParams(input);

        expect(taxed.automatic_tax).toEqual({ enabled: true });
        expect(taxed.customer_update).toEqual({ address: 'auto' });
    });

    it('never gives Legend a trial', () => {
        expect(
            buildCheckoutParams({ ...input, plan: 'legend' }).subscription_data
        ).not.toHaveProperty('trial_period_days');
    });
});

describe('buildCheckoutParams currency', () => {
    it('omits the currency unless the customer is already locked to one', () => {
        const base = {
            userId: 'u1',
            customerId: 'cus_1',
            priceId: 'price_1',
            plan: 'hero' as const,
            trialEligible: false,
            origin: 'https://x.test',
        };

        expect(buildCheckoutParams(base)).not.toHaveProperty('currency');
        expect(buildCheckoutParams({ ...base, currency: 'usd' })).toMatchObject({
            currency: 'usd',
        });
    });
});
