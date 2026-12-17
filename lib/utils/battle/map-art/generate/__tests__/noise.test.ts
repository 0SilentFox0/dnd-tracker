import { describe, expect, it } from 'vitest';

import { makeNoise } from '../noise';

const sample = (seed: number) => {
    const n = makeNoise(seed);

    return Array.from({ length: 50 }, (_, i) => n(i * 1.7, i * 0.9));
};

describe('makeNoise', () => {
    it('is deterministic for a seed', () => {
        expect(sample(5)).toEqual(sample(5));
    });

    it('differs between seeds', () => {
        expect(sample(5)).not.toEqual(sample(6));
    });

    it('stays within [0, 1)', () => {
        for (const v of [...sample(1), ...sample(4294967295), ...sample(-3)]) {
            expect(v).toBeGreaterThanOrEqual(0);
            expect(v).toBeLessThan(1);
        }
    });

    it('is smooth between neighbouring cells', () => {
        const n = makeNoise(9);

        for (let x = 0; x < 40; x++)
            expect(Math.abs(n(x + 1, 7) - n(x, 7))).toBeLessThan(0.35);
    });

    it('two octaves equal the default field, more octaves change it', () => {
        const base = makeNoise(5);

        expect(makeNoise(5, 2)(3.3, 4.1)).toBe(base(3.3, 4.1));
        expect(makeNoise(5, 5)(3.3, 4.1)).not.toBe(base(3.3, 4.1));
    });
});
