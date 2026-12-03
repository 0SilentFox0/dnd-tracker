import { calculateDamageWithModifiers } from '../../damage';
import {
    attackDamageContext,
    attackDamageParts,
} from '../../damage/attack-parts';
import {
    applyBalanceDamageMultiplier,
    scaleAdditionalDamage,
} from '../../damage/balance-multiplier';
import { applyHeroDmDamageMultiplier } from '../../damage/hero-dm-multiplier';
import { applyObstacle, obstacleStep } from '../../damage/obstacle';
import { multiplierRow, ruleRow, stepRow, totalRow } from '../../damage/rows';
import { applyWeaponFlat } from '../../damage/weapon-flat';
import { applyResistance } from '../../resistance';
import { suppressionFilter } from '../../spell/suppress';
import type { DamageCalculationResult } from '../../types/damage-calculations';
import { applyCriticalEffect } from '../critical';
import { applyResistanceForAdditional } from './damage';

import { AttackType, ParticipantSourceType } from '@/lib/constants/battle';
import type { CriticalEffect } from '@/lib/constants/critical-effects';
import { textRef } from '@/lib/i18n/text-ref';
import type { StaticEffect } from '@/lib/utils/abilities/schema';
import {
    attackAbilityFor,
    attackDamageModifier,
} from '@/lib/utils/battle/attack/ability';
import { critNameRef } from '@/lib/utils/battle/attack/critical';
import { attackKindOf } from '@/lib/utils/battle/common/attack-kind';
import { effectName } from '@/lib/utils/battle/common/terms';
import {
    dealsNoDamage,
    findEffectMarker,
} from '@/lib/utils/battle/participant/state';
import {
    maxOf,
    parseDice,
    parseDiceLenient,
    rollGroups,
} from '@/lib/utils/common/dice';
import { type Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { MitigateResult } from '@/lib/utils/rules/systems/types';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { DamageRow, DamageStep } from '@/types/battle-actions';
import type { BattleMapConfig } from '@/types/battle-grid';
import type { LogLine } from '@/types/text';

export interface ComputeHitDamageParams {
    map?: BattleMapConfig | null;
    attacker: BattleParticipant;
    target: BattleParticipant;
    attack: BattleAttack;
    damageRolls: number[];
    allParticipants: BattleParticipant[];
    attackRoll: {
        isCritical: boolean;
        criticalEffect?: CriticalEffect;
        margin?: number;
        location?: string;
        totalAttackValue?: number;
    };
    rules: Ruleset;
    damageMultiplier?: number;
    currentRound: number;
    actionModifiers?: StaticEffect[];
    bonusPercent?: number;
    bonusLabel?: LogLine;
    offTurn?: boolean;
    obstacle?: boolean;
    noAbilityMod?: boolean;
    rng?: () => number;
}

export interface ComputeHitDamageResult {
    damageCalculation: DamageCalculationResult;
    physicalDamage: number;
    totalFinalDamage: number;
    perTurnSpent: boolean;
    resistanceResult: { finalDamage: number; breakdown: LogLine[] };
    additionalDamageBreakdown: LogLine[];
    dmgMult: number;
    statModifier: number;
    updatedAttacker: BattleParticipant;
    updatedTarget: BattleParticipant;
    criticalEffectApplied?: CriticalEffect;
    damageSteps: DamageStep[];
    oldHp: number;
    afterHit?: MitigateResult['afterHit'];
}

interface PhysicalState {
    damage: number;
    steps: DamageStep[];
    breakdown: DamageRow[];
}

export function computeHitDamage(
    params: ComputeHitDamageParams
): ComputeHitDamageResult {
    const {
        attacker,
        target,
        attack,
        damageRolls,
        allParticipants,
        attackRoll,
        damageMultiplier,
        currentRound,
    } = params;

    let updatedAttacker = { ...attacker };

    let updatedTarget = { ...target };

    const baseDamage = damageRolls.reduce((sum, roll) => sum + roll, 0);

    const abilityModifier = attackDamageModifier(
        updatedAttacker,
        attack,
        params.rules,
        allParticipants
    );

    const statModifier = params.noAbilityMod
        ? Math.min(0, abilityModifier)
        : abilityModifier;

    const additionalDamageModifiers: Array<{ type: string; value: number }> =
        [];

    const damageCalculation = calculateDamageWithModifiers(
        updatedAttacker,
        baseDamage,
        statModifier,
        attack.type as AttackType,
        {
            allParticipants,
            targetId: target.basicInfo.id,
            additionalDamage: additionalDamageModifiers,
            ...attackDamageContext(
                updatedAttacker,
                attack,
                damageRolls,
                params.rules
            ),
            actionModifiers: params.actionModifiers,
            statKey: attackAbilityFor(updatedAttacker, attack, params.rules),
            rng: params.rng,
            suppressed: suppressionFilter(
                {
                    map: params.map,
                    participants: allParticipants,
                    rules: params.rules,
                },
                updatedAttacker
            ),
        }
    );

    let criticalEffectApplied: CriticalEffect | undefined;

    if (attackRoll.isCritical && attackRoll.criticalEffect) {
        criticalEffectApplied = attackRoll.criticalEffect;

        if (criticalEffectApplied.effect.target === 'target') {
            updatedTarget = applyCriticalEffect(
                updatedTarget,
                criticalEffectApplied,
                currentRound,
                { offTurn: params.offTurn }
            );
        } else if (criticalEffectApplied.effect.target === 'self') {
            updatedAttacker = applyCriticalEffect(
                updatedAttacker,
                criticalEffectApplied,
                currentRound,
                { offTurn: params.offTurn, source: target.basicInfo.id }
            );
        }
    }

    const state: PhysicalState = {
        damage: damageCalculation.totalDamage,
        steps: [...damageCalculation.steps],
        breakdown: damageCalculation.breakdown,
    };

    applyCriticalDamage(state, criticalEffectApplied, {
        attacker: updatedAttacker,
        attack,
        statModifier,
        rules: params.rules,
        rng: params.rng,
    });
    applyWeaponFlatStep(state, criticalEffectApplied, attack);
    applyAttackerMultipliers(state, {
        original: attacker,
        attacker: updatedAttacker,
        attack,
        bonusPercent: params.bonusPercent,
        bonusLabel: params.bonusLabel,
    });

    const dmgMult =
        damageMultiplier !== undefined && damageMultiplier >= 0
            ? damageMultiplier
            : 1;

    const physicalDamageForTarget = Math.floor(state.damage * dmgMult);

    const resistanceResult = applyResistance(
        updatedTarget,
        physicalDamageForTarget,
        attack.damageType ?? 'physical',
        {
            participants: allParticipants,
            attackKind: attackKindOf(attack.type),
            rules: params.rules,
            rng: params.rng,
        }
    );

    const {
        totalAdditionalDamage,
        additionalDamageBreakdown,
        perTurnSpent,
    } = applyResistanceForAdditional(
            updatedTarget,
            scaleAdditionalDamage(
                updatedAttacker,
                damageCalculation.additionalDamage
            ),
            dmgMult,
            allParticipants,
            attackKindOf(attack.type),
            params.rules,
            { rng: params.rng, perTurnSpent: resistanceResult.perTurnSpent }
        );

    const immune =
        physicalDamageForTarget > 0 && resistanceResult.finalDamage <= 0;

    const mitigated = mitigateHit(
        { ...params, rules: params.rules },
        {
            attacker: updatedAttacker,
            target: updatedTarget,
            weapon: baseDamage,
            amount: immune ? 0 : Math.max(resistanceResult.finalDamage, 1),
        }
    );

    if (mitigated) {
        state.steps = mitigated.steps;
        damageCalculation.breakdown = mitigated.rows;
    }

    const targetDamage = mitigated
        ? Math.floor(mitigated.amount * dmgMult)
        : resistanceResult.finalDamage;

    const unhalvedDamage = targetDamage + totalAdditionalDamage;

    const pacified = dealsNoDamage(attacker);

    const totalFinalDamage = pacified
        ? 0
        : params.obstacle
          ? applyObstacle(unhalvedDamage)
          : unhalvedDamage;

    if (pacified)
        damageCalculation.breakdown.push({
            label: textRef('battleLog.damage.rows.pacified'),
            tone: 'note',
        });

    if (dmgMult !== 1)
        state.steps.push({
            label: textRef('battleLog.damage.steps.share'),
            side: 'attacker',
            kind: 'multiplier',
            value: dmgMult,
            after: mitigated ? targetDamage : physicalDamageForTarget,
        });

    state.steps.push(...resistanceResult.steps);

    if (totalAdditionalDamage > 0)
        state.steps.push({
            label: textRef('battleLog.damage.steps.additional'),
            side: 'attacker',
            kind: 'flat',
            value: totalAdditionalDamage,
            after: unhalvedDamage,
        });

    if (params.obstacle) {
        state.steps.push(obstacleStep(unhalvedDamage));
        state.breakdown.push(
            ruleRow(),
            multiplierRow(
                textRef('battleLog.damage.rows.obstacle'),
                '0.5',
                totalFinalDamage
            )
        );
    }

    return {
        damageCalculation,
        physicalDamage: state.damage,
        totalFinalDamage,
        resistanceResult,
        perTurnSpent,
        additionalDamageBreakdown,
        dmgMult,
        statModifier,
        updatedAttacker,
        updatedTarget,
        criticalEffectApplied,
        damageSteps: state.steps,
        oldHp: updatedTarget.combatStats.currentHp,
        ...(mitigated?.afterHit && { afterHit: mitigated.afterHit }),
    };
}

function applyCriticalDamage(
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

function applyWeaponFlatStep(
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

function applyAttackerMultipliers(
    state: PhysicalState,
    ctx: {
        original: BattleParticipant;
        attacker: BattleParticipant;
        attack: BattleAttack;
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

    const heroDm = applyHeroDmDamageMultiplier(
        ctx.attacker,
        ctx.attack.type as AttackType,
        state.damage
    );

    state.damage = heroDm.damage;

    if (heroDm.breakdownRow) {
        state.breakdown.push(ruleRow(), heroDm.breakdownRow);
        state.steps.push({
            label: textRef('battleLog.damage.steps.archetype'),
            side: 'attacker',
            kind: 'multiplier',
            value: heroDm.multiplier,
            after: state.damage,
        });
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

function mitigateHit(
    params: ComputeHitDamageParams & { rules: Ruleset },
    input: {
        attacker: BattleParticipant;
        target: BattleParticipant;
        weapon: number;
        amount: number;
    }
): {
    amount: number;
    steps: DamageStep[];
    rows: DamageRow[];
    afterHit?: MitigateResult['afterHit'];
} | null {
    const { margin, location, totalAttackValue } = params.attackRoll;

    if (margin === undefined) return null;

    const result = ruleSystemOf(params.rules).combat.damage({
        rules: params.rules,
        crit: params.attackRoll.isCritical,
        hit: {
            ...input,
            weapon: input.weapon + (params.attack.damageBonus ?? 0),
            margin,
            location: location ?? '',
            attackRoll: totalAttackValue,
            attack: params.attack,
            map: params.map,
            rng: params.rng ?? Math.random,
            ...(params.offTurn && { offTurn: true }),
        },
    }).mitigated;

    if (!result) return null;

    let running = 0;

    const steps = result.steps.map<DamageStep>((s) => {
        running += s.value;

        return {
            label: s.label,
            side: s.side,
            kind: 'flat',
            value: s.value,
            after: running,
        };
    });

    const rows = [
        ...result.steps.map((s) =>
            stepRow(s.label, s.value > 0 ? `+${s.value}` : s.value)
        ),
        ruleRow(),
        totalRow(result.totalLabel, result.amount),
    ];

    return { amount: result.amount, steps, rows, afterHit: result.afterHit };
}
