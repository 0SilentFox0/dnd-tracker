import { describe, expect, it } from 'vitest';

import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { computeHitDamage } from '@/lib/utils/battle/attack/process/hit/compute';
import { attackDamageParts } from '@/lib/utils/battle/damage/attack-parts';
import { getAttackAbilityModifier } from '@/lib/utils/common/calculations';
import { diceMax } from '@/lib/utils/common/dice';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { CRITICAL_SUCCESS_EFFECTS } from '@/systems/d20/rules/crit/attack-table';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { CriticalEffect } from '@/types/battle/crits';

const maxCrit = CRITICAL_SUCCESS_EFFECTS.find(
    (e) => e.effect.type === 'max_damage'
) as CriticalEffect;

const club: BattleAttack = {
    id: 'c',
    name: 'Палиця',
    type: AttackType.MELEE,
    attackBonus: 0,
    damageDice: '2d6+1d4',
    damageType: 'bludgeoning',
};

const target = makeParticipant({
    id: 't',
    side: ParticipantSide.ENEMY,
    hp: 99,
    maxHp: 99,
});

const crit = (attacker: BattleParticipant) =>
    computeHitDamage({
        rules: DEFAULT_RULES,
        attacker,
        target,
        attack: club,
        damageRolls: [1, 1, 1],
        allParticipants: [attacker, target],
        attackRoll: { isCritical: true, criticalEffect: maxCrit },
        currentRound: 1,
    }).physicalDamage;

describe('крит max_damage', () => {
    it('юніт: максимум усіх груп кубиків зброї', () => {
        const p = makeParticipant({ id: 'u' });

        const unit = {
            ...p,
            basicInfo: { ...p.basicInfo, sourceType: 'unit' as const },
        };

        expect(crit(unit)).toBe(
            16 + getAttackAbilityModifier(unit.abilities, AttackType.MELEE)
        );
    });

    it('герой: зброя плюс кубики рівня', () => {
        const p = makeParticipant({ id: 'h', level: 5 });

        const hero = {
            ...p,
            abilities: { ...p.abilities, meleeMultiplier: 1 },
        };

        expect(crit(hero)).toBe(
            diceMax(attackDamageParts(hero, club, DEFAULT_RULES).formula) +
                getAttackAbilityModifier(hero.abilities, AttackType.MELEE)
        );
    });
});

describe('крит max_damage: вільний текст кубиків', () => {
    it('«2d6 + STR» дає максимум першої групи, не менше за звичайне влучання', () => {
        const p = makeParticipant({ id: 'u' });

        const unit = {
            ...p,
            basicInfo: { ...p.basicInfo, sourceType: 'unit' as const },
        };

        const free = { ...club, damageDice: '2d6 + STR' };

        const run = (isCritical: boolean) =>
            computeHitDamage({
                rules: DEFAULT_RULES,
                attacker: unit,
                target,
                attack: free,
                damageRolls: [1, 1],
                allParticipants: [unit, target],
                attackRoll: {
                    isCritical,
                    criticalEffect: isCritical ? maxCrit : undefined,
                },
                currentRound: 1,
            }).physicalDamage;

        expect(run(true)).toBe(
            12 + getAttackAbilityModifier(unit.abilities, AttackType.MELEE)
        );
        expect(run(true)).toBeGreaterThanOrEqual(run(false));
    });
});
