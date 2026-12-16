import { describe, expect, it } from 'vitest';

import { assertFeature, assertLimit } from '../entitlements';

describe('assertLimit', () => {
    it('allows below the limit and throws at it with the limit param', () => {
        expect(() => assertLimit('free', 'campaigns', 0)).not.toThrow();
        expect(() => assertLimit('free', 'campaigns', 1)).toThrow(
            expect.objectContaining({
                message: 'errors.planLimit',
                status: 403,
                params: { limit: 1 },
            })
        );
    });
});

describe('assertFeature', () => {
    it('throws for a missing feature with the feature param', () => {
        expect(() => assertFeature('hero', 'customDice')).not.toThrow();
        expect(() => assertFeature('free', 'customDice')).toThrow(
            expect.objectContaining({
                message: 'errors.planFeature',
                status: 403,
                params: { feature: 'customDice' },
            })
        );
    });
});
