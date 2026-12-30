import { describe, expect, it } from 'vitest';

import { type PageRange, paginate } from '@/lib/utils/common/book/paginate';

const covered = (pages: PageRange[]) =>
    pages.flatMap(({ from, to }) =>
        Array.from({ length: to - from }, (_, i) => from + i)
    );

describe('paginate', () => {
    it('gives no pages for no blocks', () => {
        expect(paginate([], 100)).toEqual([]);
        expect(paginate([], 0)).toEqual([]);
    });

    it('keeps blocks that fill the page exactly together', () => {
        expect(paginate([40, 60, 10], 100)).toEqual([
            { from: 0, to: 2 },
            { from: 2, to: 3 },
        ]);
    });

    it('counts the gaps between blocks, not before the first', () => {
        expect(paginate([40, 40, 40], 100, { gap: 20 })).toEqual([
            { from: 0, to: 2 },
            { from: 2, to: 3 },
        ]);
        expect(paginate([40, 60], 100, { gap: 1 })).toEqual([
            { from: 0, to: 1 },
            { from: 1, to: 2 },
        ]);
    });

    it('moves a heading to the page of its block', () => {
        expect(
            paginate([60, 20, 60], 100, { keepWithNext: new Set([1]) })
        ).toEqual([
            { from: 0, to: 1 },
            { from: 1, to: 3 },
        ]);
    });

    it('moves a run of headings together', () => {
        expect(
            paginate([60, 10, 10, 60], 100, { keepWithNext: new Set([1, 2]) })
        ).toEqual([
            { from: 0, to: 1 },
            { from: 1, to: 4 },
        ]);
    });

    it('leaves a closing heading where it fits', () => {
        expect(paginate([60, 20], 100, { keepWithNext: new Set([1]) })).toEqual(
            [{ from: 0, to: 2 }]
        );
        expect(paginate([90, 20], 100, { keepWithNext: new Set([1]) })).toEqual(
            [
                { from: 0, to: 1 },
                { from: 1, to: 2 },
            ]
        );
    });

    it('gives a too tall block its own page', () => {
        expect(paginate([20, 300, 20], 100)).toEqual([
            { from: 0, to: 1 },
            { from: 1, to: 2, oversize: true },
            { from: 2, to: 3 },
        ]);
    });

    it('keeps a heading with the oversize block after it', () => {
        expect(
            paginate([50, 20, 300, 20], 100, { keepWithNext: new Set([1]) })
        ).toEqual([
            { from: 0, to: 1 },
            { from: 1, to: 3, oversize: true },
            { from: 3, to: 4 },
        ]);
    });

    it('scrolls a heading and its block that do not fit together', () => {
        expect(paginate([20, 90], 100, { keepWithNext: new Set([0]) })).toEqual(
            [{ from: 0, to: 2, oversize: true }]
        );
    });

    it('loses no block whatever the headings', () => {
        const heights = [60, 60, 60, 300, 10, 60];

        for (let mask = 0; mask < 1 << heights.length; mask++) {
            const keepWithNext = new Set(
                heights.map((_, i) => i).filter((i) => mask & (1 << i))
            );

            expect(
                covered(paginate(heights, 100, { gap: 8, keepWithNext }))
            ).toEqual([0, 1, 2, 3, 4, 5]);
        }
    });

    it('puts everything on one page without a page height', () => {
        expect(paginate([500, 500], 0)).toEqual([{ from: 0, to: 2 }]);
    });
});
