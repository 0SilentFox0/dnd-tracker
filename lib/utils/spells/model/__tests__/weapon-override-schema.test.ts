import { describe, expect, it } from 'vitest';

import { SpellEffectSchema } from '../schema';

const base = {
    kind: 'weaponOverride',
    target: 'targets',
    duration: { rounds: 10 },
    appliesTo: 'melee',
};

const parse = (over: object) =>
    SpellEffectSchema.safeParse({ ...base, ...over }).success;

describe('weaponOverride schema', () => {
    it('keeps old naturalWeapon and chooseOne rows parsing', () => {
        const natural = {
            kind: 'naturalWeapon',
            attack: {
                name: 'Claws',
                attackBonus: 1,
                damageDice: '1d6',
                damageType: 'slashing',
            },
            target: 'self',
            duration: { rounds: 5 },
        };

        expect(SpellEffectSchema.safeParse(natural).success).toBe(true);
        expect(
            SpellEffectSchema.safeParse({
                kind: 'chooseOne',
                options: [natural, { kind: 'note', text: 'x' }],
            }).success
        ).toBe(true);
    });

    it('accepts a full override and a chooseOne option', () => {
        expect(
            parse({
                ability: 'spellcasting',
                die: ['1d8', '1d10', '1d12', '2d6'],
                extraDice: '1d6',
                damageType: 'radiant',
                attackBonus: 1,
                upcastEvery: 2,
                magical: true,
                consumeOnUse: true,
            })
        ).toBe(true);
        expect(
            SpellEffectSchema.safeParse({
                kind: 'chooseOne',
                options: [base, { kind: 'note', text: 'x' }],
            }).success
        ).toBe(true);
    });

    it('allows empty tiers in a tier array', () => {
        expect(parse({ extraDice: ['', '', '1d6', '2d6'] })).toBe(true);
    });

    it('rejects a missing appliesTo', () => {
        const { appliesTo: _a, ...rest } = base;

        expect(SpellEffectSchema.safeParse(rest).success).toBe(false);
    });

    it('rejects a die array that is not four long', () => {
        expect(parse({ die: ['1d8', '1d10', '1d12'] })).toBe(false);
        expect(parse({ die: ['1d8', '1d10', '1d12', '2d6', '3d6'] })).toBe(
            false
        );
    });

    it('rejects upcastEvery 0', () => {
        expect(parse({ upcastEvery: 0 })).toBe(false);
    });
});
