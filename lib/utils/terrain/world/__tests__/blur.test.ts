import { describe, expect, it } from 'vitest';

import { blurPlan,gaussBlur } from '@/lib/utils/terrain/world/blur';

describe('gaussBlur', () => {
    it('keeps a constant field constant', () => {
        const out = gaussBlur(new Float32Array(20 * 15).fill(0.5), 20, 15, 3);

        for (const v of out) {
            expect(v).toBeCloseTo(0.5, 5);
        }
    });

    it('spreads an impulse symmetrically preserving the sum', () => {
        const w = 64;

        const src = new Float32Array(w * w);

        src[32 * w + 32] = 1;

        const out = gaussBlur(src, w, w, 4);

        const sum = out.reduce((a, b) => a + b, 0);

        expect(Math.abs(sum - 1)).toBeLessThan(0.01);
        expect(Math.max(...out)).toBeLessThan(0.05);
        expect(out[32 * w + 28]).toBeCloseTo(out[32 * w + 36], 6);
    });

    it('copies for sigma 0 and handles 1xN', () => {
        const src = Float32Array.from([1, 2, 3, 4]);

        const copy = gaussBlur(src, 2, 2, 0);

        expect(copy).toEqual(src);
        expect(copy).not.toBe(src);
        expect(() => gaussBlur(new Float32Array(9).fill(1), 1, 9, 5)).not.toThrow();
        expect(() => gaussBlur(new Float32Array(9).fill(1), 9, 1, 5)).not.toThrow();
    });
});

describe('blurPlan', () => {
    it('picks a downscale keeping the kernel small', () => {
        expect(blurPlan(1).down).toBe(1);

        const big = blurPlan(43);

        expect(big.down).toBeGreaterThanOrEqual(4);
        expect(big.radius).toBeLessThanOrEqual(25);
    });

    it('is monotone in sigma', () => {
        let prev = 1;

        for (let s = 0.5; s < 80; s += 0.5) {
            const d = blurPlan(s).down;

            expect(d).toBeGreaterThanOrEqual(prev);
            prev = d;
        }
    });
});
