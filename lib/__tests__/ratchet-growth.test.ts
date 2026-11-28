import { describe, expect, it } from 'vitest';

import { cycleFileCounts } from '@/scripts/shared/cycles';
import {
    allowGrowthReason,
    growthOf,
    growthVerdict,
    movesOf,
} from '@/scripts/shared/ratchet-growth';

describe('growthOf', () => {
    it('reports the grown keys when the total grows', () => {
        expect(
            growthOf({ a: 2, b: 1, c: 1, d: 0 }, { a: 1, b: 1, c: 0 })
        ).toEqual(['a: 1 -> 2', 'c: 0 -> 1']);
        expect(growthOf({ x: 1 }, {})).toEqual(['x: 0 -> 1']);
    });

    it('lets a split or move with the same total pass', () => {
        const prev = { 'big.ts': 4 };

        const next = { 'a.ts': 2, 'b.ts': 2 };

        expect(growthOf(next, prev)).toEqual([]);
        expect(movesOf(next, prev)).toEqual(['a.ts: 0 -> 2', 'b.ts: 0 -> 2']);
    });

    it('refuses a split that also grows the total', () => {
        expect(growthOf({ 'a.ts': 3, 'b.ts': 2 }, { 'big.ts': 4 })).toEqual([
            'a.ts: 0 -> 3',
            'b.ts: 0 -> 2',
        ]);
    });

    it('treats shrinking as fine', () => {
        expect(growthOf({ a: 1 }, { a: 5, b: 2 })).toEqual([]);
        expect(movesOf({ a: 1 }, { a: 5, b: 2 })).toEqual([]);
    });
});

describe('allowGrowthReason', () => {
    it('reads the reason after the flag', () => {
        expect(allowGrowthReason(['--write', '--allow-growth', 'why'])).toBe(
            'why'
        );
    });

    it('is null without the flag and empty without a reason', () => {
        expect(allowGrowthReason(['--write'])).toBeNull();
        expect(allowGrowthReason(['--allow-growth'])).toBe('');
        expect(allowGrowthReason(['--allow-growth', '--write'])).toBe('');
    });
});

describe('growthVerdict', () => {
    it('passes without growth', () => {
        expect(growthVerdict('f.json', [], ['--write'])).toEqual({ ok: true });
    });

    it('refuses growth without a reason', () => {
        const v = growthVerdict('f.json', ['a: 0 -> 1'], ['--write']);

        expect(v.ok).toBe(false);
        expect(v.message).toContain('a: 0 -> 1');
    });

    it('accepts growth with a reason and echoes it', () => {
        const v = growthVerdict(
            'f.json',
            ['a: 0 -> 1'],
            ['--write', '--allow-growth', 'new module']
        );

        expect(v.ok).toBe(true);
        expect(v.message).toContain('Ratchet-growth: f.json - new module');
    });

    it('refuses an empty reason', () => {
        expect(
            growthVerdict('f.json', ['a: 0 -> 1'], ['--allow-growth']).ok
        ).toBe(false);
    });
});

describe('cycleFileCounts', () => {
    it('flattens SCC strings to files', () => {
        expect(cycleFileCounts(['a | b', 'c | d'])).toEqual({
            a: 1,
            b: 1,
            c: 1,
            d: 1,
        });
    });
});
