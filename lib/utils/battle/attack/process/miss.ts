import { buildBattleActionForMiss } from './actions';

import { applyDamageToTarget } from '@/lib/utils/battle/attack/process/hit/damage';
import { attackSourceOf } from '@/lib/utils/battle/attack/source';
import {
    type ActionFlow,
    applyFlowDamage,
    fire,
    getP,
    put,
    settleDowned,
} from '@/lib/utils/battle/common/action-flow';
import { attackKindOf } from '@/lib/utils/battle/common/attack-kind';
import { applyBalanceDamageMultiplier } from '@/lib/utils/battle/damage/balance-multiplier';
import { mitigateBySystem } from '@/lib/utils/battle/damage/system-mitigate';
import { applyResistance } from '@/lib/utils/battle/resistance';
import { markPerTurnSpent } from '@/lib/utils/battle/resistance/reductions';
import type { AttackRollResult } from '@/lib/utils/battle/types/attack';
import type { ProcessAttackResult } from '@/lib/utils/battle/types/attack-process';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleAttack } from '@/types/battle';

export interface HandleMissParams {
    flow: ActionFlow;
    attackerId: string;
    targetId: string;
    attack: BattleAttack;
    d20Roll: number;
    attackRoll: AttackRollResult;
    targetAC: number;
    currentRound: number;
    battleId: string;
    landed?: true;
}

export function handleMiss(
    params: HandleMissParams
): Omit<ProcessAttackResult, 'summons' | 'sceneState'> {
    const {
        flow,
        attackerId,
        targetId,
        attack,
        d20Roll,
        attackRoll,
        targetAC,
        currentRound,
        battleId,
    } = params;

    fire(flow, {
        type: 'miss',
        actorId: attackerId,
        targetId,
        attackKind: attackKindOf(attack.type),
    });

    const target = getP(flow, targetId);

    const guaranteedDamage = applyBalanceDamageMultiplier(
        getP(flow, attackerId),
        attack.guaranteedDamage ?? 0
    ).damage;

    let actualGuaranteedDamage = 0;

    if (guaranteedDamage > 0) {
        const resisted = applyResistance(
            target,
            guaranteedDamage,
            attack.damageType ?? 'physical',
            {
                participants: flow.ps,
                attackKind: attackKindOf(attack.type),
                rules: flow.ctx.rules,
                attacker: getP(flow, attackerId),
            }
        );

        actualGuaranteedDamage = mitigateBySystem({
            target,
            amount: resisted.finalDamage,
            damageType: attack.damageType ?? 'physical',
            source: 'extra',
            attacker: getP(flow, attackerId),
            rules: flow.ctx.rules,
            rng: flow.ctx.rng,
        }).amount;

        put(
            flow,
            applyDamageToTarget(
                resisted.perTurnSpent ? markPerTurnSpent(target) : target,
                actualGuaranteedDamage,
                flow.ctx.rules
            )
        );
        applyFlowDamage(
            flow,
            target,
            actualGuaranteedDamage,
            undefined,
            undefined,
            attack.damageType,
            attackerId
        );
        settleDowned(flow, targetId, attackerId);
    }

    ruleSystemOf(flow.ctx.rules).combat.attack?.masteries?.onStrike({
        flow,
        attackerId,
        targetId,
        attack,
        hit: false,
    });

    fire(flow, {
        type: 'attack',
        phase: 'after',
        actorId: attackerId,
        targetId,
        attackKind: attackKindOf(attack.type),
        ...attackSourceOf(attack),
    });

    const battleAction = buildBattleActionForMiss({
        attacker: getP(flow, attackerId),
        target,
        targetAfter: getP(flow, targetId),
        attack,
        d20Roll,
        attackRoll,
        targetAC,
        guaranteedDamage: actualGuaranteedDamage,
        messages: flow.messages,
        landed: params.landed,
        battleId,
        currentRound,
    });

    return {
        success: false,
        attackRoll,
        targetUpdated: getP(flow, targetId),
        attackerUpdated: getP(flow, attackerId),
        allParticipantsUpdated: flow.ps,
        battleAction,
    };
}
