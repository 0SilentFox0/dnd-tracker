import { describe, expect, it } from 'vitest';

import { mulberry32, rewindable } from '@/lib/utils/common/rng';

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
