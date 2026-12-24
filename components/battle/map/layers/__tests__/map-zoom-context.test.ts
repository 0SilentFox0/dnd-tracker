import { describe, expect, it } from 'vitest';

import { bucketZoom } from '../map-zoom-context';

describe('bucketZoom', () => {
    it('rounds to quarter steps so small wheel ticks share a value', () => {
        expect(bucketZoom(1.02)).toBe(1);
        expect(bucketZoom(1.1)).toBe(1);
        expect(bucketZoom(1.13)).toBe(1.25);
        expect(bucketZoom(2.4)).toBe(2.5);
    });

    it('never falls to zero: menus are divided by it', () => {
        expect(bucketZoom(0.1)).toBe(0.25);
    });
});
