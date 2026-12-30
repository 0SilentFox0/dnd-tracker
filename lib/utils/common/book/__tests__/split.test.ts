import { describe, expect, it } from 'vitest';

import {
    probeBlocks,
    splitByPrefix,
    splitIntoPieces,
} from '@/lib/utils/common/book/split';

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

describe('splitByPrefix minTail', () => {
    it('leaves no one or two parts alone on the last piece', () => {
        const prefix = [0, 10, 20, 30, 40, 50, 60, 70];

        expect(
            splitByPrefix(prefix, { first: 60, page: 100, minTail: 3 })
        ).toEqual([
            { from: 0, to: 4 },
            { from: 4, to: 7 },
        ]);
    });
});

describe('splitIntoPieces', () => {
    const measured = (
        heights: number[],
        prefixes: Record<number, number[]> = {}
    ) => ({ gap: 0, heights, prefixes });

    const table = { atoms: 4, splitInPlace: true };

    const prefixes = { 1: [0, 20, 40, 60, 80] };

    it('fills the rest of a page with a part of a block that would move', () => {
        const blocks = [{ atoms: 1 }, table];

        expect(probeBlocks(blocks, measured([50, 80]), 100)).toEqual([1]);
        expect(
            splitIntoPieces(blocks, measured([50, 80], prefixes), 100)
        ).toEqual([
            { block: 0, from: 0, to: 1 },
            { block: 1, from: 0, to: 2 },
            { block: 1, from: 2, to: 4 },
        ]);
    });

    it('moves it whole when little room is left, and keeps a card whole', () => {
        const whole = [
            { block: 0, from: 0, to: 1 },
            { block: 1, from: 0, to: 4 },
        ];

        expect(
            splitIntoPieces(
                [{ atoms: 1 }, table],
                measured([80, 80], prefixes),
                100
            )
        ).toEqual(whole);
        expect(
            splitIntoPieces(
                [{ atoms: 1 }, { atoms: 4 }],
                measured([50, 80], prefixes),
                100
            )
        ).toEqual(whole);
    });

    it('drops a list whose entries all stand on one page without it', () => {
        const blocks = [
            { atoms: 1, keepWithNext: true },
            { atoms: 1, redundantUpTo: 3 },
            { atoms: 1 },
            { atoms: 1 },
        ];

        const kept = (heights: number[]) =>
            splitIntoPieces(blocks, measured(heights), 100).map((p) => p.block);

        expect(kept([20, 50, 40, 40])).toEqual([0, 2, 3]);
        expect(kept([20, 50, 40, 50])).toEqual([0, 1, 2, 3]);
    });
});

describe('splitIntoPieces introduction of a list', () => {
    const measured = (
        heights: number[],
        prefixes: Record<number, number[]> = {}
    ) => ({ gap: 0, heights, prefixes });

    const blocks = [
        { atoms: 1 },
        { atoms: 1, introduces: true },
        { atoms: 4, splitInPlace: true },
    ];

    const prefixes = { 2: [0, 20, 40, 60, 80] };

    const kept = (heights: number[]) =>
        splitIntoPieces(blocks, measured(heights, prefixes), 100);

    it('keeps it with the first item and divides the list after it', () => {
        expect(kept([20, 20, 80])).toEqual([
            { block: 0, from: 0, to: 1 },
            { block: 1, from: 0, to: 1, keep: true },
            { block: 2, from: 0, to: 3 },
            { block: 2, from: 3, to: 4 },
        ]);
    });

    it('counts it in the room of a list that moves to its page', () => {
        expect(kept([70, 20, 80]).slice(1)).toEqual([
            { block: 1, from: 0, to: 1, keep: true },
            { block: 2, from: 0, to: 4 },
        ]);
    });

    it('leaves it alone when a page cannot hold it with the first item', () => {
        expect(kept([20, 90, 80])[1]).toEqual({ block: 1, from: 0, to: 1 });
    });
});
