import { describe, expect, it } from 'vitest';

import { cycleFileCounts } from '@/scripts/shared/cycles';
import {
    allowGrowthReason,
    growthOf,
    growthVerdict,
} from '@/scripts/shared/ratchet-growth';
import { type Snapshot, snapshotVerdicts } from '@/scripts/shared/system-ratchet';

describe('growthOf', () => {
    it('reports every new or higher entry', () => {
        expect(
            growthOf({ a: 2, b: 1, c: 1, d: 0 }, { a: 1, b: 1, c: 0 })
        ).toEqual(['a: 1 -> 2', 'c: 0 -> 1']);
        expect(growthOf({ x: 1 }, {})).toEqual(['x: 0 -> 1']);
    });

    it('a lower entry does not pay for a new one, also in a split or a move', () => {
        expect(growthOf({ 'a.ts': 2, 'b.ts': 2 }, { 'big.ts': 4 })).toEqual([
            'a.ts: 0 -> 2',
            'b.ts: 0 -> 2',
        ]);
        expect(growthOf({ a: 1, b: 2 }, { a: 9 })).toEqual(['b: 0 -> 2']);
    });

    it('treats shrinking as fine', () =>
        expect(growthOf({ a: 1 }, { a: 5, b: 2 })).toEqual([]));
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
    const allow = ['--write', '--allow-growth', 'new module'];

    it('passes without growth', () => {
        expect(growthVerdict('f.json', { a: 1 }, { a: 2 }, [])).toEqual({
            ok: true,
        });
    });

    it('refuses growth without a reason', () => {
        const v = growthVerdict('f.json', { a: 1 }, {}, ['--write']);

        expect(v.ok).toBe(false);
        expect(v.message).toContain('a: 0 -> 1');
    });

    it('accepts growth with a reason and echoes it with the number it approves', () => {
        const v = growthVerdict('f.json', { a: 1, b: 2 }, { b: 2 }, allow);

        expect(v.ok).toBe(true);
        expect(v.message).toContain(
            'Ratchet-growth: f.json 2 -> 3 - new module'
        );
        expect(v.message).toContain('a: 0 -> 1');
    });

    it('refuses an empty reason', () => {
        expect(
            growthVerdict('f.json', { a: 1 }, {}, ['--allow-growth']).ok
        ).toBe(false);
    });

    it('a move needs a reason too, and shows both ends', () => {
        const next = { 'old.ts': 1, 'new.ts': 3 };

        const prev = { 'old.ts': 4 };

        const v = growthVerdict('f.json', next, prev, ['--write']);

        expect(v.ok).toBe(false);
        expect(v.message).toContain('new.ts: 0 -> 3');
        expect(v.message).toContain('old.ts: 4 -> 1');
        expect(growthVerdict('f.json', next, prev, allow).ok).toBe(true);
    });

    it('a long function does not become three', () =>
        expect(
            growthVerdict(
                'f.json',
                { b: 130, c: 130, d: 130 },
                { a: 429 },
                []
            ).ok
        ).toBe(false));
});

describe('the system snapshot', () => {
    const empty = {
        imports: [],
        surface: { code: {}, schema: [], messages: [] },
        literals: {},
        vocab: {},
        coreImports: {},
    };

    const verdicts = (
        next: Partial<Snapshot>,
        recorded: Partial<Snapshot>,
        argv: string[] = ['--write']
    ) =>
        snapshotVerdicts(
            { ...empty, ...next },
            { ...empty, ...recorded },
            argv
        ).filter((v) => !v.ok);

    const legendary = 'lib/server/battles/legendary-mutation.ts';

    it('refuses a new file paid for by a word that left another one', () => {
        const next = { vocab: { d20: { [legendary]: 37, 'lib/new.ts': 4 } } };

        const recorded = { vocab: { d20: { [legendary]: 41 } } };

        const [refused] = verdicts(next, recorded);

        expect(refused.message).toContain('d20 lib/new.ts: 0 -> 4');
        expect(
            verdicts(next, recorded, ['--allow-growth', 'moved'])
        ).toEqual([]);
    });

    it.each<[string, Partial<Snapshot>, Partial<Snapshot>]>([
        [
            'imports',
            { imports: [{ file: 'b.ts', reason: 'x' }] },
            { imports: [{ file: 'a.ts', reason: 'x' }] },
        ],
        [
            'surface code',
            { surface: { ...empty.surface, code: { a: 1, b: 1 } } },
            { surface: { ...empty.surface, code: { a: 2 } } },
        ],
        [
            'surface schema',
            { surface: { ...empty.surface, schema: ['Foo.lair'] } },
            { surface: { ...empty.surface, schema: ['Foo.morale'] } },
        ],
        [
            'surface messages',
            { surface: { ...empty.surface, messages: ['uk:a.lair'] } },
            { surface: { ...empty.surface, messages: ['uk:a.morale'] } },
        ],
        ['literals', { literals: { a: 1, b: 1 } }, { literals: { a: 2 } }],
        [
            'core imports',
            { coreImports: { ui: { a: 3, b: 1 } } },
            { coreImports: { ui: { a: 2, b: 2 } } },
        ],
        [
            'vocabulary of another system',
            { vocab: { d20: { a: 1 }, wfrp: {} } },
            { vocab: { d20: {}, wfrp: { a: 1 } } },
        ],
    ])('refuses a covered growth of %s', (_, next, recorded) =>
        expect(verdicts(next, recorded)).toHaveLength(1)
    );

    it('passes when entries only fall', () =>
        expect(
            verdicts({ literals: { a: 1 } }, { literals: { a: 2, b: 1 } })
        ).toEqual([]));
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
