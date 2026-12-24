import { describe, expect, it, vi } from 'vitest';

import { memoLast, memoOn } from '@/lib/utils/common/memo-last';

describe('memoLast', () => {
    it('computes again only for other arguments, and remembers one answer', () => {
        const compute = vi.fn((a: number, b: object | null) => ({ a, b }));

        const memo = memoLast(compute);

        const first = memo(1, null);

        expect(memo(1, null)).toBe(first);
        expect(memo(1, first)).toEqual({ a: 1, b: first });
        expect(memo(1, null)).not.toBe(first);
        expect(compute).toHaveBeenCalledTimes(3);
    });

    it('keeps an answer of undefined, but not a failure', () => {
        const compute = vi.fn().mockReturnValueOnce(undefined).mockImplementation(() => {
            throw new Error('no');
        });

        const memo = memoLast(compute);

        expect(memo(1)).toBeUndefined();
        expect(memo(1)).toBeUndefined();
        expect(() => memo(2)).toThrow('no');
        expect(() => memo(2)).toThrow('no');
        expect(compute).toHaveBeenCalledTimes(3);
    });
});

describe('memoOn', () => {
    it('gives the kept answer to a copy with the same values under the keys', () => {
        const compute = vi.fn(({ a }: { a: number[] }) => a.length);

        const memo = memoOn<{ a: number[]; b: number }, 'a', number>(['a'], compute);

        const a = [1, 2];

        const copies = [{ a, b: 1 }, { a, b: 2 }, { a: [1], b: 2 }];

        expect(copies.map(memo)).toEqual([2, 2, 1]);
        expect(compute).toHaveBeenCalledTimes(2);
    });
});
