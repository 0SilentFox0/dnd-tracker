import { describe, expect, it } from 'vitest';

import {
    approvedFiles,
    ratchetGrowth,
    ratchetSize,
} from '@/scripts/shared/ratchet-vs-main';

describe('ratchetSize', () => {
    it('sums numeric-count objects', () => {
        expect(ratchetSize({ 'a.ts': 2, 'b.ts': 3 })).toBe(5);
    });

    it('counts object elements of arrays as one each', () => {
        expect(ratchetSize([{ file: 'a' }, { glob: 'b', reason: 'r' }])).toBe(
            2
        );
    });

    it('counts array strings and string-valued objects', () => {
        expect(ratchetSize(['a', 'b'])).toBe(2);
        expect(ratchetSize({ a: 'why', b: 'why' })).toBe(2);
    });

    it('recurses into nested objects', () => {
        expect(ratchetSize({ code: { a: 5, b: 1 }, other: { c: 2 } })).toBe(8);
    });

    it('treats empty containers as zero', () => {
        expect(ratchetSize([])).toBe(0);
        expect(ratchetSize({})).toBe(0);
    });
});

describe('ratchetGrowth', () => {
    it('reports growth with sizes', () => {
        expect(ratchetGrowth('r.json', { a: 2 }, { a: 1 })).toEqual({
            name: 'r.json',
            base: 1,
            current: 2,
        });
    });

    it('passes equal and shrunk ratchets', () => {
        expect(ratchetGrowth('r.json', { a: 1 }, { a: 1 })).toBeNull();
        expect(ratchetGrowth('r.json', { a: 1 }, { a: 4 })).toBeNull();
    });

    it('treats a new file as base 0', () => {
        expect(ratchetGrowth('r.json', ['x'], null)?.base).toBe(0);
        expect(ratchetGrowth('r.json', [], null)).toBeNull();
    });
});

describe('approvedFiles', () => {
    it('parses Ratchet-growth trailers', () => {
        const log = [
            'feat: x',
            '',
            'Ratchet-growth: ratchets/a.json - temporary exemption',
            '',
            'fix: y',
            'Ratchet-growth: ratchets/b.json - other reason',
            'Ratchet-growth: ratchets/c.json -',
            'Ratchet-growth: nope',
        ].join('\n');

        expect([...approvedFiles(log)].sort()).toEqual([
            'ratchets/a.json',
            'ratchets/b.json',
        ]);
    });
});
