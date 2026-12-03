import { describe, expect, it } from 'vitest';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import {
    applyResolvedScaling,
    resolveSummonScaling,
} from '@/lib/utils/battle/summon/scaling';

const caster = makeParticipant({ id: 'c' });

const ctx = (slotLevel: number) => ({
    caster,
    slotLevel,
    spellLevel: 5,
    spellDc: 15,
    spellAttack: 7,
});

const dragon = {
    ac: '14+slotLevel',
    hp: '50+10*(slotLevel-5)',
    attacks: 'floor(slotLevel/2)',
};

describe('resolveSummonScaling', () => {
    it.each([
        [5, { ac: 19, hp: 50, attacks: 2 }],
        [7, { ac: 21, hp: 70, attacks: 3 }],
        [9, { ac: 23, hp: 90, attacks: 4 }],
    ])('Summon Dragon at slot %i', (slot, expected) => {
        expect(resolveSummonScaling(dragon, ctx(slot))).toEqual(expected);
    });

    it('drops a broken formula and keeps the rest', () => {
        expect(
            resolveSummonScaling({ hp: 'foo+', ac: '10+slotLevel' }, ctx(5))
        ).toEqual({ ac: 15 });
    });

    it('exposes spellDc and spellAttack', () => {
        expect(
            resolveSummonScaling(
                { attackBonus: 'spellAttack', damage: 'spellDc-10' },
                ctx(5)
            )
        ).toEqual({ attackBonus: 7, damage: 5 });
    });

    it('undefined gives an empty result', () => {
        expect(resolveSummonScaling(undefined, ctx(5))).toEqual({});
    });
});

describe('applyResolvedScaling', () => {
    const attack = {
        name: 'Bite',
        type: 'melee' as const,
        attackBonus: 4,
        damageDice: '1d6',
        damageType: 'piercing',
        damageBonus: 1,
    };

    const base = makeParticipant({ id: 'u', hp: 10, maxHp: 10 });

    const unit = {
        ...base,
        battleData: { ...base.battleData, attacks: [attack] },
    };

    it('applies hp, ac, attack bonus, damage and attacks per action', () => {
        const out = applyResolvedScaling(unit, {
            hp: 70,
            ac: 21,
            attackBonus: 9,
            damage: 3,
            attacks: 3,
        });

        expect(out.combatStats).toMatchObject({
            maxHp: 70,
            currentHp: 70,
            armorClass: 21,
        });
        expect(out.battleData.attacks[0]).toMatchObject({
            attackBonus: 9,
            damageBonus: 4,
        });
        expect(
            out.battleData.resolvedAbilities.find((a) => a.id === 'multiattack')
                ?.effects[0]
        ).toMatchObject({ stat: 'attacksPerAction', flat: 2 });
    });

    it('empty scaling leaves the participant unchanged', () => {
        expect(applyResolvedScaling(unit, {})).toEqual(unit);
    });
});
