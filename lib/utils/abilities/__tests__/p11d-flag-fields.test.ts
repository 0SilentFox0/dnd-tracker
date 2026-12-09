import { describe, expect, it } from 'vitest';

import { BaseEffectSchema, StaticEffectSchema } from '@/lib/utils/abilities/schema';

describe('spell flags and perTarget schemas', () => {
    it('spellImmunity takes a level limit that may rise with the slot', () => {
        expect(
            StaticEffectSchema.safeParse({
                kind: 'flag',
                flag: 'spellImmunity',
                maxLevel: 5,
                upcastLevel: true,
            }).success
        ).toBe(true);
        expect(
            StaticEffectSchema.safeParse({ kind: 'flag', flag: 'spellImmunity', maxLevel: 10 }).success
        ).toBe(false);
        expect(
            StaticEffectSchema.safeParse({ kind: 'flag', flag: 'spellImmunity' }).success
        ).toBe(true);
    });

    it('spellFailure needs a percent from 1 to 100', () => {
        const ok = { kind: 'flag', flag: 'spellFailure', percent: 25, somaticOnly: true };

        expect(StaticEffectSchema.safeParse(ok).success).toBe(true);
        expect(StaticEffectSchema.safeParse({ ...ok, percent: 0 }).success).toBe(false);
        expect(StaticEffectSchema.safeParse({ ...ok, percent: 101 }).success).toBe(false);
    });

    it('randomOf accepts perTarget', () => {
        const note = { kind: 'note', text: 'x' };

        expect(
            BaseEffectSchema.safeParse({ kind: 'randomOf', perTarget: true, options: [note, note] }).success
        ).toBe(true);
        expect(
            BaseEffectSchema.safeParse({ kind: 'randomOf', perTarget: false, options: [note, note] }).success
        ).toBe(false);
    });
});
