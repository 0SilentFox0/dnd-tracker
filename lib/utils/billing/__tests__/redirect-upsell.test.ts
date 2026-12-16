import { describe, expect, it } from 'vitest';

import { assertStripeUrl } from '../redirect';
import { planGate } from '../upsell';

describe('assertStripeUrl', () => {
    it('accepts https Stripe hosts', () => {
        expect(assertStripeUrl('https://checkout.stripe.com/c/pay/x')).toContain(
            'checkout.stripe.com'
        );
        expect(assertStripeUrl('https://billing.stripe.com/p/session/x')).toContain(
            'billing.stripe.com'
        );
    });

    it.each([
        'http://checkout.stripe.com/x',
        'https://evil.com/x',
        'https://checkout.stripe.com.evil.com/x',
        'javascript:alert(1)',
        'not a url',
    ])('rejects %s', (url) => {
        expect(() => assertStripeUrl(url)).toThrow();
    });
});

describe('planGate', () => {
    it('returns the message for gate errors', () => {
        expect(planGate({ errorKey: 'errors.planLimit', error: 'm' })).toEqual({
            message: 'm',
        });
        expect(planGate({ errorKey: 'errors.planFeature' })).toEqual({});
    });

    it('returns null for anything else', () => {
        expect(planGate({ errorKey: 'errors.forbidden' })).toBeNull();
        expect(planGate(null)).toBeNull();
        expect(planGate('x')).toBeNull();
    });
});
