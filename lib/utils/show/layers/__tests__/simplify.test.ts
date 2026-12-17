import { describe, expect, it } from 'vitest';

import { simplifyStroke } from '@/lib/utils/show/layers/simplify';

describe('simplifyStroke', () => {
    it('collapses collinear points', () => {
        const pts = Array.from({ length: 100 }, (_, i) => [
            i / 100,
            i / 100,
        ]).flat();

        expect(simplifyStroke(pts)).toHaveLength(4);
    });

    it('keeps zig-zag corners', () => {
        const pts = [0, 0, 0.2, 0.2, 0.4, 0, 0.6, 0.2, 0.8, 0];

        expect(simplifyStroke(pts)).toEqual(pts);
    });

    it('caps a noisy stroke', () => {
        let seed = 7;

        const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

        const pts = Array.from({ length: 3000 }, () => [rnd(), rnd()]).flat();

        expect(simplifyStroke(pts).length / 2).toBeLessThanOrEqual(512);
    });

    it('rounds to 4 decimals', () => {
        const out = simplifyStroke([0.123456, 0.654321, 0.9, 0.1, 0.5, 0.5]);

        for (const v of out) expect(v).toBe(Math.round(v * 1e4) / 1e4);
    });
});
