import { buildAbortedAttackAction } from './actions';
import type { AttackRun, Modifiers, SecondRoll } from './attack-run';

import { applyRollUses } from '@/lib/utils/abilities/engine/core/run/usage';
import {
    type ActionFlow,
    appendHpChanges,
    fireNested,
    getP,
    put,
    settleDowned,
} from '@/lib/utils/battle/common/action-flow';
import { diceBonusLine } from '@/lib/utils/battle/common/dice-bonus-line';
import {
    damageTakenEvent,
    hpPool,
} from '@/lib/utils/battle/common/emit-events';
import type { AttackRollResult } from '@/lib/utils/battle/types/attack';
import type { ProcessAttackResult } from '@/lib/utils/battle/types/attack-process';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { ResolveAttackCtx } from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';

interface Judged {
    second: SecondRoll;
    targetAC: number;
    isHit: boolean;
    landed?: true;
    attackRoll: AttackRollResult;
    /** What the verdict counted, cover included: a reaction re-judges with the same */
    modifiers: Modifiers;
}

export function abortedResult(run: AttackRun): ProcessAttackResult {
    const { params, flow, before, attackerId, targetId } = run;

    const battleAction = buildAbortedAttackAction(
        getP(flow, attackerId),
        params.target,
        params.attack,
        flow.messages,
        params.battleId,
        params.currentRound
    );

    appendHpChanges(battleAction, before, flow.ps);

    return {
        success: false,
        summons: flow.summons,
        sceneState: flow.sceneState,
        attackRoll: abortedRoll(run),
        targetUpdated: getP(flow, targetId),
        attackerUpdated: getP(flow, attackerId),
        allParticipantsUpdated: flow.ps,
        battleAction,
    };
}

function attackCtx(run: AttackRun, modifiers?: Modifiers): ResolveAttackCtx {
    const { flow, attackerId, targetId, params } = run;

    return {
        attacker: getP(flow, attackerId),
        target: getP(flow, targetId),
        attack: params.attack,
        participants: flow.ps,
        rules: flow.ctx.rules,
        rng: flow.ctx.rng,
        manualRoll: params.d20Roll,
        sceneState: flow.sceneState,
        system: params.system,
        roll: {
            advantage: params.advantageRoll,
            disadvantage: params.disadvantageRoll,
            mode: params.rollMode,
            inspiration: params.inspiration,
        },
        modifiers,
        map: flow.ctx.map,
        crit: flow.ctx.crit,
        round: flow.ctx.round,
    };
}

function abortedRoll(run: AttackRun): AttackRollResult {
    return ruleSystemOf(run.flow.ctx.rules).combat.abortedRoll(attackCtx(run));
}

/** A rule system's own update may wound (a riposte, a fumble): that is damage like any other */
function putAnswered(
    flow: ActionFlow,
    id: string,
    update: (p: BattleParticipant) => BattleParticipant
): void {
    const before = getP(flow, id);

    const after = update(before);

    put(flow, after);

    const event = damageTakenEvent({
        actorId: null,
        targetId: id,
        amount: hpPool(before) - hpPool(after),
    });

    fireNested(flow, event);
}

export function judge(run: AttackRun, actionModifiers: Modifiers): Judged {
    const { flow, attackerId } = run;

    const { coverAc } = run.params;

    const modifiers: Modifiers = coverAc
        ? {
              ...actionModifiers,
              [run.targetId]: [
                  ...(actionModifiers[run.targetId] ?? []),
                  { kind: 'modifyStat', stat: 'armor', flat: coverAc },
              ],
          }
        : actionModifiers;

    const r = ruleSystemOf(flow.ctx.rules).combat.resolveAttack(
        attackCtx(run, modifiers)
    );

    if (r.scene) flow.sceneState = r.scene;

    flow.ps = applyRollUses(flow.ps, r.uses, flow.ctx.round);

    flow.messages.push(...r.lines);

    if (r.attackRoll.bonusDice?.length)
        flow.messages.push(
            diceBonusLine(
                getP(flow, attackerId).basicInfo.name,
                r.attackRoll.bonusDice
            )
        );

    if (r.attackerUpdate) putAnswered(flow, attackerId, r.attackerUpdate);

    if (r.targetUpdate) put(flow, r.targetUpdate(getP(flow, run.targetId)));

    if (r.guardianUpdate) {
        const { id, apply } = r.guardianUpdate;

        putAnswered(flow, id, apply);
        settleDowned(flow, id, run.targetId);
    }

    return {
        second: r.attackRoll.secondRoll,
        targetAC: r.defenseValue ?? 0,
        isHit: r.isHit,
        landed: r.landed,
        attackRoll: r.attackRoll,
        modifiers,
    };
}
