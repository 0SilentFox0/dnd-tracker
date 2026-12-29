import { describe, expect, it } from 'vitest';

import { splitByPrefix } from '@/lib/utils/common/book/split';

describe('splitByPrefix', () => {
    it('fills pages and repeats the head of the block', () => {
        expect(
            splitByPrefix([20, 60, 100, 140, 180], { first: 100, page: 100 })
        ).toEqual([
            { from: 0, to: 2 },
            { from: 2, to: 4 },
        ]);
    });

    it('gives the first piece only the room left after a heading', () => {
        expect(
            splitByPrefix([0, 40, 80, 120], { first: 50, page: 100 })
        ).toEqual([
            { from: 0, to: 1 },
            { from: 1, to: 3 },
        ]);
    });

    it('keeps one part even when it is higher than a page', () => {
        expect(splitByPrefix([0, 500, 520], { first: 100, page: 100 })).toEqual(
            [
                { from: 0, to: 1 },
                { from: 1, to: 2 },
            ]
        );
    });
});
