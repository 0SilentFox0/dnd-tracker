import { resolveHit } from './hit';

import { textRef } from '@/lib/i18n/translate/text-ref';
import { applyRollUses } from '@/lib/utils/abilities/engine/core/run/usage';
import type { CritFlavor } from '@/lib/utils/battle/attack/crit/critical';
import {
    critDamageRolls,
    critDoublesDice,
} from '@/lib/utils/battle/attack/crit/dice';
import { eventRollMode } from '@/lib/utils/battle/attack/event-roll-mode';
import { buildBattleActionForHit } from '@/lib/utils/battle/attack/process/actions';
import {
    type AttackRun,
    consume,
    type DiceState,
    type Modifiers,
    reactToAttack,
} from '@/lib/utils/battle/attack/process/attack-run';
import { attackSourceOf } from '@/lib/utils/battle/attack/source';
import {
    appendHpChanges,
    fire,
    getP,
} from '@/lib/utils/battle/common/action-flow';
import { attackKindOf } from '@/lib/utils/battle/common/attack-kind';
import { attackDamageParts } from '@/lib/utils/battle/damage/attack-parts';
import type { AttackRollResult } from '@/lib/utils/battle/types/attack';
import type { ProcessAttackResult } from '@/lib/utils/battle/types/attack-process';
import { rollDie } from '@/lib/utils/common/dice';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleAction } from '@/types/battle/actions';

/** The client sends no dice for a miss it predicted; when the verdict is a hit, the server rolls them */
function rollUnsentDice(run: AttackRun, dice: DiceState): void {
    if (dice.damageRolls.length > 0 || dice.slots.length === 0) return;

    const { flow } = run;

    dice.damageRolls = dice.slots.map((sides) => rollDie(sides, flow.ctx.rng));
    dice.damageFrom = 0;
    flow.messages.push(
        textRef('battleLog.attack.serverDamageDice', {
            rolls: dice.damageRolls.join(', '),
        })
    );
}

function settleDamageDice(
    run: AttackRun,
    attackRoll: AttackRollResult,
    dice: DiceState
): void {
    const { flow, attackerId, params } = run;

    rollUnsentDice(run, dice);

    if (!critDoublesDice(flow.ctx.rules, attackRoll.isCritical)) return;

    const doubled = critDamageRolls({
        formula: attackDamageParts(
            getP(flow, attackerId),
            params.attack,
            flow.ctx.rules
        ).formula,
        rolls: dice.damageRolls,
        rng: flow.ctx.rng,
    });

    if (doubled.serverRolled.length > 0)
        dice.damageFrom = Math.min(
            dice.damageFrom ?? dice.damageRolls.length,
            dice.damageRolls.length
        );

    dice.damageRolls = doubled.rolls;
    dice.slots = [...dice.slots, ...dice.slots];
    flow.messages.push(
        textRef('battleLog.crit.doubled', {
            server: doubled.serverRolled.length
                ? textRef('battleLog.crit.doubledServer', {
                      rolls: doubled.serverRolled.join(', '),
                  })
                : '',
        })
    );
}

interface HitStage {
    attackRoll: AttackRollResult;
    targetAC: number;
    critFlavor: CritFlavor | undefined;
    dice: DiceState;
    actionModifiers: Modifiers;
    finish: <T extends { actionDetails: BattleAction['actionDetails'] }>(
        action: T
    ) => T;
}

export function hitResult(run: AttackRun, stage: HitStage): ProcessAttackResult {
    const { params, flow, before, attackerId, targetId } = run;

    const { attackRoll, targetAC, critFlavor, dice, actionModifiers } = stage;

    const { attack, currentRound, battleId } = params;

    settleDamageDice(run, attackRoll, dice);

    const adjusted = ruleSystemOf(flow.ctx.rules).combat.attack?.adjustDamageDice?.(
        {
            participants: flow.ps,
            attackerId,
            targetId,
            attack,
            rolls: dice.damageRolls,
            slots: dice.slots,
            rng: flow.ctx.rng,
            round: currentRound,
            map: flow.ctx.map,
            rules: flow.ctx.rules,
        }
    );

    if (adjusted) {
        dice.damageRolls = adjusted.rolls;

        if (adjusted.rerolled) dice.damageFrom = 0;

        flow.messages.push(...adjusted.lines);
        flow.ps = applyRollUses(flow.ps, adjusted.uses, currentRound);
    }

    const { hitDamage, vampirismHeal } = resolveHit({
        flow,
        attackerId,
        targetId,
        attack,
        damageRolls: dice.damageRolls,
        attackRoll,
        damageMultiplier: params.damageMultiplier,
        currentRound,
        actionModifiers: actionModifiers[attackerId],
        bonusPercent: params.bonusPercent,
        bonusLabel: params.bonusLabel,
        obstacle: params.obstacle,
        noAbilityMod: params.noAbilityMod,
        riders: params.riders,
        hitSpells: params.hitSpells,
        battleId,
    });

    reactToAttack(run);

    if (params.obstacle)
        flow.messages.unshift(
            textRef('battleLog.attack.obstacle', {
                damage: hitDamage.totalFinalDamage,
            })
        );

    fire(flow, {
        type: 'attack',
        phase: 'after',
        actorId: attackerId,
        targetId,
        attackKind: attackKindOf(attack.type),
        ...attackSourceOf(attack),
        ...eventRollMode(attackRoll),
    });

    const battleAction = buildBattleActionForHit({
        attacker: getP(flow, attackerId),
        target: getP(flow, targetId),
        attack,
        d20Roll: params.d20Roll,
        damageRolls: dice.damageRolls,
        attackRoll,
        targetAC,
        hitDamage,
        messages: flow.messages,
        vampirismHeal,
        battleId,
        currentRound,
        critFlavor,
    });

    stage.finish(battleAction);
    appendHpChanges(battleAction, before, flow.ps);

    return consume(
        run,
        {
            success: true,
            attackRoll,
            damage: {
                totalDamage: hitDamage.damageCalculation.totalDamage,
                finalDamage: hitDamage.totalFinalDamage,
                breakdown: hitDamage.damageCalculation.breakdown,
                resistanceBreakdown: hitDamage.resistanceResult.breakdown,
                additionalDamageBreakdown: hitDamage.additionalDamageBreakdown,
            },
            targetUpdated: getP(flow, targetId),
            attackerUpdated: getP(flow, attackerId),
            allParticipantsUpdated: flow.ps,
            criticalEffectApplied: hitDamage.criticalEffectApplied,
            battleAction,
        },
        true
    );
}
