import { describe, expect, it } from 'vitest';

import { attackAbilityOf } from '../ability';
import { effectiveAttack } from '../effective-attack';

import { AttackType } from '@/lib/constants/battle';
import {
    makeEffect,
    makeParticipant,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { attackAbilityKey } from '@/lib/utils/common/calculations';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type {
    BattleAttack,
    BattleParticipant,
    WeaponOverrideState,
} from '@/types/battle';

const MELEE: BattleAttack = {
    id: 'club',
    name: 'Club',
    type: AttackType.MELEE,
    attackBonus: 2,
    damageDice: '1d6',
    damageType: 'bludgeoning',
};

const BOW: BattleAttack = { ...MELEE, id: 'bow', type: AttackType.RANGED };

const bearing = (...states: WeaponOverrideState[]): BattleParticipant => {
    const p = makeParticipant({ id: 'p' });

    return {
        ...p,
        battleData: {
            ...p.battleData,
            attacks: [MELEE, BOW],
            activeEffects: states.map((weaponOverride, i) =>
                makeEffect(`wo${i}`, { weaponOverride })
            ),
        },
    };
};

describe('effectiveAttack', () => {
    it('extraDamageType splits the extra dice type from the main damage type', () => {
        const p = bearing({
            appliesTo: 'all',
            extraDice: '1d6',
            extraDamageType: 'radiant',
        });

        expect(effectiveAttack(p, MELEE)).toMatchObject({
            damageType: 'bludgeoning',
            extraDamage: { dice: '1d6', type: 'radiant' },
        });
    });

    it('without extraDamageType the extra dice follow the main type', () => {
        const p = bearing({
            appliesTo: 'all',
            damageType: 'radiant',
            extraDice: '1d6',
        });

        expect(effectiveAttack(p, MELEE).extraDamage).toEqual({
            dice: '1d6',
            type: 'radiant',
        });
    });

    it('returns the same object when nothing applies', () => {
        const p = bearing();

        expect(effectiveAttack(p, MELEE)).toBe(MELEE);
    });

    it('leaves ranged attacks alone for a melee override', () => {
        const p = bearing({ appliesTo: 'melee', die: '1d8' });

        expect(effectiveAttack(p, BOW)).toBe(BOW);
        expect(effectiveAttack(p, MELEE).damageDice).toBe('1d8');
    });

    it('skips granted attacks', () => {
        const granted = { ...MELEE, id: 'granted:c1:0' };

        const p = bearing({ appliesTo: 'all', die: '1d12' });

        expect(effectiveAttack(p, granted)).toBe(granted);
    });

    it('the newest effect wins', () => {
        const p = bearing(
            { appliesTo: 'all', die: '1d8' },
            { appliesTo: 'all', die: '1d10' }
        );

        expect(effectiveAttack(p, MELEE).damageDice).toBe('1d10');
    });

    it('applies bonuses, type, extra dice, magical and the ability', () => {
        const p = bearing({
            appliesTo: 'all',
            attackBonus: 1,
            damageBonus: 2,
            damageType: 'radiant',
            extraDice: '1d6',
            magical: true,
            ability: 'wisdom',
        });

        expect(effectiveAttack(p, MELEE)).toEqual({
            ...MELEE,
            attackBonus: 3,
            damageBonus: 2,
            damageType: 'radiant',
            extraDamage: { dice: '1d6', type: 'radiant' },
            properties: 'magical',
            abilityOverride: 'wisdom',
            overridden: true,
        });
        expect(MELEE.attackBonus).toBe(2);
    });

    it('abilityOverride changes the ability the attack uses', () => {
        const p = bearing({ appliesTo: 'all', ability: 'wisdom' });

        const base = attackAbilityOf(DEFAULT_RULES, p, MELEE);

        const over = attackAbilityOf(
            DEFAULT_RULES,
            p,
            effectiveAttack(p, MELEE)
        );

        expect(base.key).toBe(attackAbilityKey(p.abilities, MELEE.type));
        expect(over.key).toBe('wisdom');
    });
});
