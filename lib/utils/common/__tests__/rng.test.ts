import { describe, expect, it } from 'vitest';

import { mulberry32, mulberryAt, rewindable } from '@/lib/utils/common/rng';

describe('rewindable', () => {
    it('replays from the mark, then goes on with the source', () => {
        const plain = mulberry32(7);

        const expected = Array.from({ length: 5 }, () => plain());

        const rng = rewindable(mulberry32(7));

        expect(rng()).toBe(expected[0]);

        const rewind = rng.mark();

        expect([rng(), rng()]).toEqual(expected.slice(1, 3));
        rewind();
        expect([rng(), rng(), rng(), rng()]).toEqual(expected.slice(1));
    });

    it('does not wrap twice: everyone shares one position', () => {
        const rng = rewindable(mulberry32(7));

        expect(rewindable(rng)).toBe(rng);
    });
});

describe('mulberry32', () => {
    it('repeats for a seed and stays in [0, 1)', () => {
        const a = mulberry32(1);

        const b = mulberry32(1);

        for (let i = 0; i < 20; i++) {
            const v = a();

            expect(v).toBe(b());
            expect(v).toBeGreaterThanOrEqual(0);
            expect(v).toBeLessThan(1);
        }
    });
});

describe('mulberryAt', () => {
    it('is the n-th number of the sequence', () => {
        for (const seed of [0, 7, 2 ** 31, 4294967295, -5]) {
            const rng = mulberry32(seed);

            const drawn = Array.from({ length: 8 }, () => rng());

            expect(drawn.map((_, i) => mulberryAt(seed, i + 1))).toEqual(drawn);
        }
    });
});
