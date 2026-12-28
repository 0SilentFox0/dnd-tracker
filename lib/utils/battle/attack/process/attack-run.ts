import { spendAttack } from '@/lib/utils/battle/attack/attacks-left';
import {
    activeEffectIds,
    consumeAttackEffects,
} from '@/lib/utils/battle/attack/consume-effects';
import {
    type ActionFlow,
    fire,
    getP,
    put,
} from '@/lib/utils/battle/common/action-flow';
import { damageDiceSlots } from '@/lib/utils/battle/damage/attack-parts';
import { spendOwnAction } from '@/lib/utils/battle/economy/access';
import { secondAttackCost } from '@/lib/utils/battle/economy/costs';
import { castSpell } from '@/lib/utils/battle/spell';
import { runAutoReactions } from '@/lib/utils/battle/spell/auto-reaction';
import type { AttackRollResult } from '@/lib/utils/battle/types/attack';
import type {
    ProcessAttackParams,
    ProcessAttackResult,
} from '@/lib/utils/battle/types/attack-process';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';

export type Modifiers = ReturnType<typeof fire>['actionModifiers'];

export interface AttackRun {
    params: ProcessAttackParams;
    flow: ActionFlow;
    before: BattleParticipant[];
    attackerId: string;
    targetId: string;
    existedBefore: ReturnType<typeof activeEffectIds>;
}

export interface DiceState {
    slots: ReturnType<typeof damageDiceSlots>;
    damageFrom: number | undefined;
    damageRolls: number[];
}

export type SecondRoll = AttackRollResult['secondRoll'];

export function reactToAttack(run: AttackRun): void {
    const { flow, attackerId, targetId, params } = run;

    runAutoReactions(
        flow,
        {
            attackerId,
            targetId,
            targetHpBefore: params.target.combatStats.currentHp,
        },
        castSpell
    );
}

export function spendAttackAction(run: AttackRun): void {
    const { params, flow, attackerId } = run;

    if (params.actionSpent) return;

    const attacker = getP(flow, attackerId);

    const free = params.secondary
        ? ruleSystemOf(flow.ctx.rules).combat.secondaryAttack?.free?.(
              attacker,
              params.attack,
              params.currentRound
          )
        : undefined;

    const cost = params.secondary ? secondAttackCost(flow.ctx.rules) : null;

    const spent =
        cost?.kind === 'minor'
            ? spendOwnAction(attacker, cost, flow.ctx.rules)
            : spendAttack(attacker, flow.ps, params.attack, flow.ctx.rules);

    put(flow, free ?? spent);
}

export function consume(
    run: AttackRun,
    r: Omit<ProcessAttackResult, 'summons' | 'sceneState'>,
    hit: boolean
): ProcessAttackResult {
    const { flow, attackerId, targetId, existedBefore } = run;

    flow.ps = consumeAttackEffects(flow.ps, {
        attackerId,
        targetId,
        hit,
        existedBefore,
    });

    return {
        ...r,
        summons: flow.summons,
        sceneState: flow.sceneState,
        allParticipantsUpdated: flow.ps,
        attackerUpdated: getP(flow, attackerId),
        targetUpdated: getP(flow, targetId),
    };
}
