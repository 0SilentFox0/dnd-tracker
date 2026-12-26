import type { AttackMode, RollOutcome } from './attack-flow';
import type { AttackContext } from './forced-for';

import { autoCritsAdjacent } from '@/lib/utils/battle/attack/adjacent-crit';
import { predictAttack } from '@/lib/utils/battle/attack/bonus';
import { cancelCritIfImmune } from '@/lib/utils/battle/attack/crit-immunity';
import { critRulesOf } from '@/lib/utils/battle/attack/crit-rules';
import { critThresholdOf } from '@/lib/utils/battle/attack/crit-threshold';
import { resolveAttackRoll } from '@/lib/utils/battle/common/attack-roll-helpers';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

export interface RollInput {
    d20: number;
    second?: number;
    mode: AttackMode;
}

export function rollOutcomeOf(
    attacker: BattleParticipant,
    target: BattleParticipant,
    attack: BattleAttack,
    ctx: AttackContext,
    roll: RollInput
): RollOutcome {
    const { totalBonus, targetAC } = predictAttack(
        attacker,
        target,
        attack,
        ctx.order,
        { round: ctx.round, map: ctx.map, rules: ctx.rules }
    );

    const crit = critRulesOf(ctx.rules);

    const { d20, second, mode } = roll;

    const r = resolveAttackRoll(
        {
            attackRoll: d20,
            ...(mode === 'advantage' &&
                second !== undefined && { advantageRoll: second }),
            ...(mode === 'disadvantage' &&
                second !== undefined && { disadvantageRoll: second }),
        },
        targetAC,
        totalBonus,
        {
            critOn: critThresholdOf(
                ctx.rules,
                ctx.order,
                attacker.basicInfo.id
            ),
            fumbleOn: crit.fumbleOn,
        }
    );

    if (!r.crit && (r.critFail || !r.hit))
        return r.critFail ? 'critFail' : 'miss';

    // the same two rules the server applies to a hit
    const isCritical =
        r.crit ||
        autoCritsAdjacent({
            participants: ctx.order,
            attacker,
            target,
            attack,
            map: ctx.map,
        });

    const judged = cancelCritIfImmune(
        { isCritical },
        ctx.order,
        target.basicInfo.id
    );

    return judged.roll.isCritical ? 'crit' : 'hit';
}
