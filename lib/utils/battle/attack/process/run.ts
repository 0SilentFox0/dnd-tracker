import {
    type AttackRun,
    consume,
    type DiceState,
    reactToAttack,
    type SecondRoll,
    spendAttackAction,
} from './attack-run';
import { handleCriticalFail } from './critical-fail';
import { abortedResult, judge } from './judge';
import { handleMiss } from './miss';

import {
    isActive,
    isAttackable,
    withSelf,
} from '@/lib/utils/abilities/engine/core/participants';
import type { AbilityRunContext } from '@/lib/utils/abilities/engine/core/types';
import { activeEffectIds } from '@/lib/utils/battle/attack/consume-effects';
import { critFlavorOf } from '@/lib/utils/battle/attack/crit/critical';
import { hitResult } from '@/lib/utils/battle/attack/process/hit/result';
import { spendRidersOnMiss } from '@/lib/utils/battle/attack/process/hit/rider';
import { attackSourceOf } from '@/lib/utils/battle/attack/source';
import {
    type ActionFlow,
    appendHpChanges,
    fire,
    getP,
} from '@/lib/utils/battle/common/action-flow';
import { attackKindOf } from '@/lib/utils/battle/common/attack-kind';
import { damageDiceSlots } from '@/lib/utils/battle/damage/attack-parts';
import { attackDiceRolls } from '@/lib/utils/battle/dice-record';
import { reactToHit } from '@/lib/utils/battle/reaction/hit-against';
import type { AttackRollResult } from '@/lib/utils/battle/types/attack';
import type {
    ProcessAttackParams,
    ProcessAttackResult,
} from '@/lib/utils/battle/types/attack-process';
import { rngOf } from '@/lib/utils/common/rng';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleAction } from '@/types/battle/actions';

export type { ProcessAttackParams, ProcessAttackResult };

const runContext = (params: ProcessAttackParams): AbilityRunContext => ({
    round: params.currentRound,
    rng: rngOf(params),
    map: params.map,
    rules: params.rules,
    crit: params.crit,
    onStrikeBack: params.onStrikeBack,
});

export function processAttack(
    params: ProcessAttackParams
): ProcessAttackResult {
    const { attacker, target, attack, d20Roll, allParticipants, currentRound } =
        params;

    const attackerId = attacker.basicInfo.id;

    const targetId = target.basicInfo.id;

    const before = withSelf(withSelf(allParticipants, target), attacker);

    const flow: ActionFlow = {
        ps: before,
        messages: [],
        summons: [],
        ctx: runContext(params),
        sceneState: params.sceneState,
    };

    const run: AttackRun = {
        params,
        flow,
        before,
        attackerId,
        targetId,
        existedBefore: activeEffectIds(flow.ps),
    };

    spendAttackAction(run);

    const { actionModifiers } = fire(flow, {
        type: 'attack',
        phase: 'before',
        actorId: attackerId,
        targetId,
        attackKind: attackKindOf(attack.type),
        ...attackSourceOf(attack),
    });

    if (
        !isAttackable(getP(flow, targetId)) ||
        !isActive(getP(flow, attackerId))
    )
        return abortedResult(run);

    const judged = judge(run, actionModifiers);

    const { second, attackRoll } = judged;

    let { targetAC, isHit } = judged;

    if (isHit && !attackRoll.isCritical) {
        const reacted = reactToHit(flow, {
            attackerId,
            targetId,
            attackKind: attackKindOf(attack.type),
            total: attackRoll.totalAttackValue,
            defense: targetAC,
            fumble: !!attackRoll.isCriticalFail,
            attackerExtra: judged.modifiers[attackerId],
            targetExtra: judged.modifiers[targetId],
        });

        if (reacted) {
            isHit = reacted.isHit;
            targetAC = reacted.defense;
        }
    }

    const dice: DiceState = {
        slots: damageDiceSlots(getP(flow, attackerId), attack, flow.ctx.rules),
        damageFrom: params.serverRolled?.damageFrom,
        damageRolls: params.damageRolls,
    };

    const critFlavor = attackRoll.criticalEffect
        ? critFlavorOf(
              attackRoll.criticalEffect,
              getP(flow, attackerId).basicInfo.name,
              getP(flow, targetId).basicInfo.name,
              {
                  battleId: params.battleId,
                  round: currentRound,
                  attackerId,
                  targetId,
              }
          )
        : undefined;

    const finish = <T extends { actionDetails: BattleAction['actionDetails'] }>(
        action: T
    ): T => withRollDetails(run, action, attackRoll, second, dice);

    const branch = {
        critFlavor,
        flow,
        attackerId,
        targetId,
        attack,
        d20Roll,
        attackRoll,
        targetAC,
        currentRound,
        battleId: params.battleId,
    };

    if (!isHit) spendRidersOnMiss(flow, { attackerId, attack });

    const missHandler =
        attackRoll.isCriticalFail && attackRoll.criticalEffect
            ? handleCriticalFail
            : !isHit
              ? handleMiss
              : undefined;

    if (missHandler) {
        reactToAttack(run);

        const r = missHandler({ ...branch, landed: judged.landed });

        finish(r.battleAction);
        appendHpChanges(r.battleAction, before, flow.ps);

        return consume(run, r, false);
    }

    return hitResult(run, {
        attackRoll,
        targetAC,
        critFlavor,
        dice,
        actionModifiers,
        finish,
    });
}

function withRollDetails<
    T extends { actionDetails: BattleAction['actionDetails'] },
>(
    run: AttackRun,
    action: T,
    attackRoll: AttackRollResult,
    second: SecondRoll,
    dice: DiceState
): T {
    const { params, attackerId, targetId } = run;

    if (second)
        Object.assign(action.actionDetails, {
            secondRoll: second,
            chosenD20: attackRoll.chosenD20,
        });

    const damage = (action.actionDetails.damageRolls ?? []).flatMap(
        (r) => r.results
    );

    if (attackRoll.system) action.actionDetails.system = attackRoll.system;

    if (!params.recordDice || attackRoll.system) return action;

    action.actionDetails.diceRolls = attackDiceRolls({
        attackerId,
        targetId,
        sides: ruleSystemOf(params.rules).combat.dice,
        d20: params.d20Roll,
        d20Server: params.serverRolled?.d20,
        ...(second && { second, chosenD20: attackRoll.chosenD20 }),
        damage,
        slots: dice.slots,
        damageServerFrom: dice.damageFrom,
    });

    return action;
}
