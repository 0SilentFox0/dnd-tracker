import { describe, expect, it } from 'vitest';

import { describeSpellOnly } from '@/lib/utils/abilities/registry/effects/spell-only/describe';

const run = (e: unknown) =>
    describeSpellOnly(
        e as Parameters<typeof describeSpellOnly>[0],
        () => [] as ReturnType<Parameters<typeof describeSpellOnly>[1]>
    )[0] as { key: string; params: Record<string, unknown> };

describe('sheetEffect / askDm describe', () => {
    it('sheetEffect carries amount and unit', () => {
        const r = run({
            kind: 'sheetEffect',
            duration: { amount: 2, unit: 'hour' },
        });

        expect(r.key).toBe('summary.spellOnly.sheetEffect');
        expect(r.params).toMatchObject({ amount: 2, unit: 'hour' });
    });

    it('a formula amount is shown as its text', () => {
        const r = run({
            kind: 'sheetEffect',
            duration: { amount: { formula: 'wpb' }, unit: 'round' },
        });

        expect(r.params).toMatchObject({ amount: 'wpb', unit: 'round' });
    });

    it('askDm has a key', () => {
        expect(run({ kind: 'askDm' }).key).toBe('summary.spellOnly.askDm');
    });
});
