import { describe, expect, it } from 'vitest';

import { staleVersions } from '@/lib/utils/rules-history/retention';

const MB = 1024 * 1024;

const rows = (count: number, size: number) =>
    Array.from({ length: count }, (_, i) => ({ number: count - i, size }));

describe('staleVersions', () => {
    it('drops the oldest above the count limit', () => {
        expect(staleVersions(rows(30, 1))).toEqual([]);
        expect(staleVersions(rows(31, 1))).toEqual([1]);
    });

    it('drops what overflows the byte limit', () => {
        expect(staleVersions(rows(4, MB))).toEqual([1]);
    });

    it('keeps the two newest whatever they weigh', () => {
        expect(staleVersions(rows(2, 5 * MB))).toEqual([]);
        expect(staleVersions(rows(3, 5 * MB))).toEqual([1]);
    });
});
