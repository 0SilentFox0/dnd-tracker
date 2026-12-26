import { ParticipantSourceType } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { critNameRef } from '@/lib/utils/battle/attack/crit/critical';
import { effectName } from '@/lib/utils/battle/common/terms';
import { attackDamageParts } from '@/lib/utils/battle/damage/attack-parts';
import { applyBalanceDamageMultiplier } from '@/lib/utils/battle/damage/balance-multiplier';
import { multiplierRow, ruleRow } from '@/lib/utils/battle/damage/rows';
import { scaleDamage } from '@/lib/utils/battle/damage/scale';
import { applyWeaponFlat } from '@/lib/utils/battle/damage/weapon-flat';
import { findEffectMarker } from '@/lib/utils/battle/participant/state';
import { maxOf, parseDice, parseDiceLenient, rollGroups } from '@/lib/utils/common/dice';
import type { Ruleset } from '@/lib/utils/rules';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { DamageRow, DamageStep } from '@/types/battle/actions';
import type { CriticalEffect } from '@/types/battle/crits';
import type { LogLine } from '@/types/text';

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

export function applyAttackerMultipliers(
    state: PhysicalState,
    ctx: {
        original: BattleParticipant;
        attacker: BattleParticipant;
        attack: BattleAttack;
        rules: Ruleset;
        bonusPercent?: number;
        bonusLabel?: LogLine;
    }
): void {
    const weakened = findEffectMarker(ctx.original, 'weakened_next_hit');

    if (weakened) {
        state.damage = Math.floor(state.damage * weakened.value);
        state.steps.push({
            label: effectName(weakened.effect),
            side: 'attacker',
            kind: 'multiplier',
            value: weakened.value,
            after: state.damage,
        });
    }

    const scaled = scaleDamage(
        ctx.rules,
        ctx.attacker,
        state.damage,
        ctx.attack.type
    );

    state.damage = scaled.damage;

    if (scaled.log) {
        state.breakdown.push(ruleRow(), scaled.log.row);
        state.steps.push(scaled.log.step);
    }

    const balance = applyBalanceDamageMultiplier(ctx.attacker, state.damage);

    if (balance.multiplier !== 1) {
        state.damage = balance.damage;
        state.breakdown.push(
            ruleRow(),
            multiplierRow(
                textRef('battleLog.damage.rows.fairBattle'),
                balance.multiplier.toFixed(2),
                state.damage
            )
        );
        state.steps.push({
            label: textRef('battleLog.damage.steps.fairBattle'),
            side: 'attacker',
            kind: 'multiplier',
            value: balance.multiplier,
            after: state.damage,
        });
    }

    if (ctx.bonusPercent) {
        const factor = 1 + ctx.bonusPercent / 100;

        state.damage = Math.floor(state.damage * factor);
        state.steps.push({
            label: ctx.bonusLabel ?? textRef('battleLog.damage.steps.counter'),
            side: 'attacker',
            kind: 'multiplier',
            value: factor,
            after: state.damage,
        });
    }
}
