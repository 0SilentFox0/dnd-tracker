import { runAfterAttack } from './after-attack';
import { answerProvocation } from './free-strike';
import type { PhaseCtx, PhaseState } from './phase-types';
import { answerStrikeBacks, isAnswered, markStrikeChecks } from './strike-back';

import {
    findParticipant,
    mergeParticipants,
} from '@/lib/utils/abilities/engine/core/participants';
import type { StrikeBackRequest } from '@/lib/utils/abilities/engine/core/types';
import { counterStrike } from '@/lib/utils/battle/attack/counter-strike';
import { attackKindOf } from '@/lib/utils/battle/common/attack-kind';
import { withLines } from '@/lib/utils/battle/log/lines';
import type { ProcessAttackResult } from '@/lib/utils/battle/types/attack-process';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type {
    AfterAttackCtx,
    AfterAttackResult,
} from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle/actions';

interface Struck {
    target: BattleParticipant;
    /** The defender and the order as they were before the strike */
    defenderBefore: BattleParticipant;
    orderBefore: readonly BattleParticipant[];
    first: boolean;
    attackResult: ProcessAttackResult;
    requests: readonly StrikeBackRequest[];
}

/** Lets the system hooks and then the strike backs of the defender answer one strike */
export function afterStrike(
    ctx: PhaseCtx,
    st: PhaseState,
    struck: Struck
): void {
    const { input, request } = ctx;

    const { target, attackResult } = struck;

    const attackerId = request.attacker.basicInfo.id;

    const defenderId = target.basicInfo.id;

    const strike = counterStrikeOf(ctx, st, target, attackResult);

    const critFail = attackResult.attackRoll?.isCriticalFail;

    const after = runAfterAttack(
        ruleSystemOf(input.rules).combat.afterAttack ?? [],
        {
            participants: st.order,
            attackerId,
            defenderId,
            defenderBefore: struck.defenderBefore,
            criticalEffect: attackResult.criticalEffectApplied,
            first: struck.first,
            round: input.battle.currentRound,
            rules: input.rules,
            sceneState: st.sceneState,
            critFail,
            counterStrike: strike,
        }
    );

    if (after) applyAfter(ctx, st, after, attackResult.battleAction);

    const provoked = provokedOf(ctx, st, defenderId, attackResult, strike);

    if (provoked) applyAfter(ctx, st, provoked, attackResult.battleAction);

    const context = {
        first: struck.first,
        blocked:
            !!after?.handled ||
            !!provoked ||
            !!critFail ||
            attackResult.criticalEffectApplied?.effect.type ===
                'ignore_reactions',
    };

    const answered = struck.requests.length
        ? answerStrikeBacks({
              participants: st.order,
              attackerId,
              defenderId,
              attackKind: attackKindOf(request.attack.type),
              criticalEffect: attackResult.criticalEffectApplied,
              round: input.battle.currentRound,
              rules: input.rules,
              map: input.map,
              sceneState: st.sceneState,
              requests: struck.requests,
              context,
              strike,
          })
        : null;

    if (answered) {
        applyAfter(ctx, st, answered, attackResult.battleAction);
        st.strikes.push(...answered.queued);
    }

    st.order = markStrikeChecks(struck.orderBefore, st.order, defenderId, {
        ...context,
        blocked: context.blocked || (!!answered && isAnswered(answered)),
    });
}

function provokedOf(
    ctx: PhaseCtx,
    st: PhaseState,
    defenderId: string,
    attackResult: ProcessAttackResult,
    strike: AfterAttackCtx['counterStrike']
) {
    const { input, request, rng } = ctx;

    return answerProvocation({
        participants: st.order,
        attackerId: request.attacker.basicInfo.id,
        defenderId,
        criticalEffect: attackResult.criticalEffectApplied,
        round: input.battle.currentRound,
        rules: input.rules,
        sceneState: st.sceneState,
        rng,
        map: input.map,
        strike,
    });
}

function counterStrikeOf(
    ctx: PhaseCtx,
    st: PhaseState,
    target: BattleParticipant,
    attackResult: ProcessAttackResult
): AfterAttackCtx['counterStrike'] {
    const { input, request, rng } = ctx;

    return (provoked, from) => {
        const answer = counterStrike({
            participants: from?.participants ?? st.order,
            attackerId: request.attacker.basicInfo.id,
            defenderId: target.basicInfo.id,
            attack: request.attack,
            criticalEffect: attackResult.criticalEffectApplied,
            provoked,
            round: input.battle.currentRound,
            battleId: input.battleId,
            rng,
            crit: input.crit,
            map: input.map,
            rules: input.rules,
            sceneState: from?.sceneState ?? st.sceneState,
        });

        return (
            answer && {
                participants: answer.participants,
                actions: [answer.battleAction],
                sceneState: answer.sceneState,
            }
        );
    };
}

function applyAfter(
    ctx: PhaseCtx,
    st: PhaseState,
    result: AfterAttackResult,
    action: BattleAction
): void {
    // in place: the volley keeps a reference to the entry of each of its strikes
    Object.assign(action, withLines(action, result.messages ?? []));
    action.hpChanges = [...action.hpChanges, ...(result.hpChanges ?? [])];
    st.sceneState = result.sceneState ?? st.sceneState;
    st.order = mergeParticipants(st.order, result.participants);
    st.attacker =
        findParticipant(
            result.participants,
            ctx.request.attacker.basicInfo.id
        ) ?? st.attacker;
    st.actions.push(...result.actions);
}
