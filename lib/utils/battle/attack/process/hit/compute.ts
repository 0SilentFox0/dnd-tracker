import { applyResistanceForAdditional } from './damage';
import { mitigateHit } from './mitigate-hit';
import {
    applyAttackerMultipliers,
    applyCriticalDamage,
    applyWeaponFlatStep,
    type PhysicalState,
} from './physical-steps';

import { AttackType } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/translate/text-ref';
import type { StaticEffect } from '@/lib/utils/abilities/schema';
import {
    attackAbilityFor,
    attackDamageModifier,
} from '@/lib/utils/battle/attack/ability';
import { applyCriticalEffect } from '@/lib/utils/battle/attack/crit/critical';
import { attackKindOf } from '@/lib/utils/battle/common/attack-kind';
import { calculateDamageWithModifiers } from '@/lib/utils/battle/damage';
import { attackDamageContext } from '@/lib/utils/battle/damage/attack-parts';
import { scaleAdditionalDamage } from '@/lib/utils/battle/damage/balance-multiplier';
import {
    applyObstacle,
    obstacleStep,
} from '@/lib/utils/battle/damage/obstacle';
import { multiplierRow, ruleRow } from '@/lib/utils/battle/damage/rows';
import { dealsNoDamage } from '@/lib/utils/battle/participant/state';
import { applyResistance } from '@/lib/utils/battle/resistance';
import { suppressionFilter } from '@/lib/utils/battle/spell/suppress';
import type { DamageCalculationResult } from '@/lib/utils/battle/types/damage-calculations';
import { type Ruleset } from '@/lib/utils/rules';
import type { MitigateResult } from '@/lib/utils/rules/systems/types';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { DamageStep } from '@/types/battle/actions';
import type { CriticalEffect } from '@/types/battle/crits';
import type { BattleMapConfig } from '@/types/battle/grid';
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
    redirectTo?: string;
}

export function computeHitDamage(
    params: ComputeHitDamageParams
): ComputeHitDamageResult {
    const { attack, allParticipants, damageMultiplier, rules, rng } = params;

    const { baseDamage, statModifier, damageCalculation } =
        rollHitDamage(params);

    const sides = applyCriticalToSides(params);

    const state: PhysicalState = {
        damage: damageCalculation.totalDamage,
        steps: [...damageCalculation.steps],
        breakdown: damageCalculation.breakdown,
    };

    applyCriticalDamage(state, sides.criticalEffect, {
        attacker: sides.attacker,
        attack,
        statModifier,
        rules,
        rng,
    });
    applyWeaponFlatStep(state, sides.criticalEffect, attack);
    applyAttackerMultipliers(state, {
        original: params.attacker,
        attacker: sides.attacker,
        attack,
        rules,
        bonusPercent: params.bonusPercent,
        bonusLabel: params.bonusLabel,
    });

    const dmgMult =
        damageMultiplier !== undefined && damageMultiplier >= 0
            ? damageMultiplier
            : 1;

    const physicalForTarget = Math.floor(state.damage * dmgMult);

    const resisted = resistHit(params, sides, {
        physical: physicalForTarget,
        additional: damageCalculation.additionalDamage,
        dmgMult,
    });

    const immune = physicalForTarget > 0 && resisted.physical.finalDamage <= 0;

    const mitigated = mitigateHit({
        attack,
        attackRoll: params.attackRoll,
        attacker: sides.attacker,
        target: sides.target,
        weapon: baseDamage,
        amount: immune ? 0 : Math.max(resisted.physical.finalDamage, 1),
        participants: allParticipants,
        map: params.map,
        offTurn: params.offTurn,
        rules,
        rng,
    });

    if (mitigated) {
        state.steps = mitigated.steps;
        damageCalculation.breakdown = mitigated.rows;
    }

    const targetDamage = mitigated
        ? Math.floor(mitigated.amount * dmgMult)
        : resisted.physical.finalDamage;

    const totalFinalDamage = settleFinalDamage(state, {
        calculation: damageCalculation,
        dmgMult,
        shared: mitigated ? targetDamage : physicalForTarget,
        targetDamage,
        resistanceSteps: resisted.physical.steps,
        additionalDamage: resisted.additional.totalAdditionalDamage,
        pacified: dealsNoDamage(params.attacker),
        obstacle: params.obstacle,
    });

    return {
        damageCalculation,
        physicalDamage: state.damage,
        totalFinalDamage,
        resistanceResult: resisted.physical,
        perTurnSpent: resisted.additional.perTurnSpent,
        additionalDamageBreakdown:
            resisted.additional.additionalDamageBreakdown,
        dmgMult,
        statModifier,
        updatedAttacker:
            mitigated?.attackerUpdate?.(sides.attacker) ?? sides.attacker,
        updatedTarget: sides.target,
        criticalEffectApplied: sides.criticalEffect,
        damageSteps: state.steps,
        oldHp: sides.target.combatStats.currentHp,
        ...(mitigated?.afterHit && { afterHit: mitigated.afterHit }),
        ...(mitigated?.redirectTo && { redirectTo: mitigated.redirectTo }),
    };
}

function rollHitDamage(params: ComputeHitDamageParams): {
    baseDamage: number;
    statModifier: number;
    damageCalculation: DamageCalculationResult;
} {
    const { attacker, attack, damageRolls, allParticipants, rules } = params;

    const baseDamage = damageRolls.reduce((sum, roll) => sum + roll, 0);

    const abilityModifier = attackDamageModifier(
        attacker,
        attack,
        rules,
        allParticipants
    );

    const statModifier = params.noAbilityMod
        ? Math.min(0, abilityModifier)
        : abilityModifier;

    const damageCalculation = calculateDamageWithModifiers(
        attacker,
        baseDamage,
        statModifier,
        attack.type as AttackType,
        {
            allParticipants,
            targetId: params.target.basicInfo.id,
            additionalDamage: [],
            ...attackDamageContext(attacker, attack, damageRolls, rules),
            actionModifiers: params.actionModifiers,
            statKey: attackAbilityFor(attacker, attack, rules),
            rng: params.rng,
            suppressed: suppressionFilter(
                { map: params.map, participants: allParticipants, rules },
                attacker
            ),
        }
    );

    return { baseDamage, statModifier, damageCalculation };
}

interface HitSides {
    attacker: BattleParticipant;
    target: BattleParticipant;
    criticalEffect?: CriticalEffect;
}

function applyCriticalToSides(params: ComputeHitDamageParams): HitSides {
    const { attackRoll, currentRound, offTurn } = params;

    const attacker = { ...params.attacker };

    const target = { ...params.target };

    if (!attackRoll.isCritical || !attackRoll.criticalEffect)
        return { attacker, target };

    const { criticalEffect } = attackRoll;

    if (criticalEffect.effect.target === 'target')
        return {
            attacker,
            target: applyCriticalEffect(
                target,
                criticalEffect,
                currentRound,
                params.rules,
                { offTurn }
            ),
            criticalEffect,
        };

    if (criticalEffect.effect.target === 'self')
        return {
            attacker: applyCriticalEffect(
                attacker,
                criticalEffect,
                currentRound,
                params.rules,
                { offTurn, source: target.basicInfo.id }
            ),
            target,
            criticalEffect,
        };

    return { attacker, target, criticalEffect };
}

function resistHit(
    params: ComputeHitDamageParams,
    { attacker, target }: HitSides,
    damage: {
        physical: number;
        additional: DamageCalculationResult['additionalDamage'];
        dmgMult: number;
    }
) {
    const { attack, allParticipants, rules, rng } = params;

    const attackKind = attackKindOf(attack.type);

    const physical = applyResistance(
        target,
        damage.physical,
        attack.damageType ?? 'physical',
        { participants: allParticipants, attackKind, rules, rng, attacker }
    );

    const additional = applyResistanceForAdditional(
        target,
        scaleAdditionalDamage(attacker, damage.additional),
        damage.dmgMult,
        allParticipants,
        attackKind,
        rules,
        { rng, perTurnSpent: physical.perTurnSpent, attacker }
    );

    return { physical, additional };
}

/** Writes the target's side of the log and returns the damage that lands. */
function settleFinalDamage(
    state: PhysicalState,
    hit: {
        calculation: DamageCalculationResult;
        dmgMult: number;
        shared: number;
        targetDamage: number;
        resistanceSteps: DamageStep[];
        additionalDamage: number;
        pacified: boolean;
        obstacle?: boolean;
    }
): number {
    const unhalved = hit.targetDamage + hit.additionalDamage;

    const landed = hit.obstacle ? applyObstacle(unhalved) : unhalved;

    const total = hit.pacified ? 0 : landed;

    if (hit.pacified)
        hit.calculation.breakdown.push({
            label: textRef('battleLog.damage.rows.pacified'),
            tone: 'note',
        });

    if (hit.dmgMult !== 1)
        state.steps.push({
            label: textRef('battleLog.damage.steps.share'),
            side: 'attacker',
            kind: 'multiplier',
            value: hit.dmgMult,
            after: hit.shared,
        });

    state.steps.push(...hit.resistanceSteps);

    if (hit.additionalDamage > 0)
        state.steps.push({
            label: textRef('battleLog.damage.steps.additional'),
            side: 'attacker',
            kind: 'flat',
            value: hit.additionalDamage,
            after: unhalved,
        });

    if (hit.obstacle) {
        state.steps.push(obstacleStep(unhalved));
        state.breakdown.push(
            ruleRow(),
            multiplierRow(
                textRef('battleLog.damage.rows.obstacle'),
                '0.5',
                total
            )
        );
    }

    return total;
}
