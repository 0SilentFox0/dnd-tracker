import { describe, expect, it } from 'vitest';

import { hashSeed, makeNoise, mulberry32 } from '@/lib/utils/terrain/settlement/rng';

describe('settlement rng (values taken from the prototype)', () => {
    it('hashSeed matches the prototype', () => {
        expect(hashSeed('alpha|village')).toBe(6024437);
        expect(hashSeed('r42')).toBe(2877048638);
    });

    it('mulberry32 equals the prototype mulberry', () => {
        const r = mulberry32(hashSeed('alpha'));

        const got = [1, 2, 3, 4, 5].map(() => r());

        [0.2812880901619792, 0.3989524939097464, 0.9261167428921908, 0.31507744640111923, 0.30544318398460746].forEach(
            (v, i) => expect(got[i]).toBeCloseTo(v, 12)
        );
    });

    it('makeNoise.fbm matches the prototype', () => {
        expect(makeNoise(mulberry32(1)).fbm(3.3, 7.1, 4)).toBeCloseTo(0.3423030031517982, 12);
    });
});
