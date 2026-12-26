import { describe, expect, it } from 'vitest';

import { asksDm, sheetEffectOf } from '../execution';
import { SpellDefinitionSchema } from '../schema';

import { createSpellSchema } from '@/lib/schemas/content/spells';

const base = {
    dice: 0,
    cost: 'action',
    targeting: { kind: 'self' },
    resolution: { kind: 'auto' },
    raceModifiers: [],
};

const sheet = (over: Record<string, unknown> = {}) => ({
    kind: 'sheetEffect',
    duration: { amount: 1, unit: 'hour' },
    ...over,
});

const def = (effects: unknown[], executionMode?: string) =>
    SpellDefinitionSchema.safeParse({ ...base, effects, executionMode });

describe('sheetEffect / askDm schema', () => {
    it('accepts sheetEffect in utility mode', () => {
        expect(def([sheet()], 'utility').success).toBe(true);
    });

    it('rejects outside utility with utilityOnly', () => {
        for (const executionMode of [undefined, 'native', 'manual']) {
            const r = def([sheet()], executionMode);

            expect(r.success).toBe(false);
            expect(JSON.stringify(r.error?.issues)).toContain(
                'spellEditor.validation.utilityOnly'
            );
        }
    });

    it('accepts askDm in utility mode only', () => {
        expect(def([{ kind: 'askDm' }], 'utility').success).toBe(true);
        expect(def([{ kind: 'askDm' }], 'native').success).toBe(false);
    });

    it('rejects amount 0 and 100', () => {
        for (const amount of [0, 100])
            expect(
                def([sheet({ duration: { amount, unit: 'day' } })], 'utility')
                    .success
            ).toBe(false);
    });

    it('rejects more than 6 modifiers', () => {
        const mod = { kind: 'modifyStat', stat: 'ac', value: 1 };

        expect(
            def([sheet({ modifiers: Array(7).fill(mod) })], 'utility').success
        ).toBe(false);
    });

    it('createSpellSchema applies the same rule', () => {
        const input = { name: 'X', spellEffects: [sheet()] };

        expect(createSpellSchema.safeParse(input).success).toBe(false);
        expect(
            createSpellSchema.safeParse({
                ...input,
                executionMode: 'utility',
            }).success
        ).toBe(true);
    });
});

describe('sheetEffect rest benefit', () => {
    it('accepts a short rest benefit with healing dice', () => {
        const r = def(
            [sheet({ restBenefit: 'short', heal: '2d8', upcastHeal: '1d8' })],
            'utility'
        );

        expect(r.success).toBe(true);
    });

    it('rejects a long rest benefit and malformed dice', () => {
        expect(def([sheet({ restBenefit: 'long' })], 'utility').success).toBe(false);
        expect(def([sheet({ heal: 'lots' })], 'utility').success).toBe(false);
    });
});

describe('accessors', () => {
    it('sheetEffectOf and asksDm', () => {
        const d = { effects: [sheet(), { kind: 'askDm' }] } as never;

        expect(sheetEffectOf(d)?.duration.unit).toBe('hour');
        expect(asksDm(d)).toBe(true);
        expect(asksDm({ effects: [] })).toBe(false);
        expect(sheetEffectOf({ effects: [] })).toBeUndefined();
    });
});
