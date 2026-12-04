import { attackDamageParts } from '../../damage/attack-parts';
import { applyWeaponFlat } from '../../damage/weapon-flat';

import { ParticipantSourceType } from '@/lib/constants/battle';
import type { CriticalEffect } from '@/lib/constants/critical-effects';
import { critNameRef } from '@/lib/utils/battle/attack/critical';
import { maxOf, parseDice, parseDiceLenient, rollGroups } from '@/lib/utils/common/dice';
import type { Ruleset } from '@/lib/utils/rules';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { DamageRow, DamageStep } from '@/types/battle-actions';

export interface PhysicalState {
    damage: number;
    steps: DamageStep[];
    breakdown: DamageRow[];
}

export function applyCriticalDamage(
    state: PhysicalState,
    effect: CriticalEffect | undefined,
    ctx: {
        attacker: BattleParticipant;
        attack: BattleAttack;
        statModifier: number;
        rules: Ruleset;
        rng?: () => number;
    }
): void {
    if (effect?.effect.type === 'double_damage') {
        state.damage *= 2;
        state.steps.push({
            label: critNameRef(effect),
            side: 'attacker',
            kind: 'multiplier',
            value: 2,
            after: state.damage,
        });
    }

    if (effect?.effect.type === 'max_damage') {
        const before = state.damage;

        const { formula, weaponDice } = attackDamageParts(
            ctx.attacker,
            ctx.attack,
            ctx.rules
        );

        const weaponFlat =
            ctx.attacker.basicInfo.sourceType ===
            ParticipantSourceType.CHARACTER
                ? (parseDice(weaponDice)?.flat ?? 0) +
                  (ctx.attack.damageBonus ?? 0)
                : 0;

        state.damage =
            maxOf(parseDiceLenient(formula)) + weaponFlat + ctx.statModifier;
        state.steps.push({
            label: critNameRef(effect),
            side: 'attacker',
            kind: 'flat',
            value: state.damage - before,
            after: state.damage,
        });
    }

    if (effect?.effect.type === 'additional_damage') {
        const extra = rollGroups([{ count: 1, size: 6 }], ctx.rng)[0];

        state.damage += extra;
        state.steps.push({
            label: critNameRef(effect),
            side: 'attacker',
            kind: 'flat',
            value: extra,
            after: state.damage,
        });
    }
}

export function applyWeaponFlatStep(
    state: PhysicalState,
    effect: CriticalEffect | undefined,
    attack: BattleAttack
): void {
    if (effect?.effect.type === 'max_damage') return;

    const flat = applyWeaponFlat(state.damage, attack);

    state.damage = flat.damage;

    if (flat.step && flat.rows) {
        state.breakdown.push(...flat.rows);
        state.steps.push(flat.step);
    }
}

