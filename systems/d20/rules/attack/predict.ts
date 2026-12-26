import { critThresholdOf } from '@/lib/utils/battle/kit';
import type {
    RollPrediction,
    RollVerdict,
} from '@/lib/utils/rules/systems/types';
import {
    autoCritsAdjacent,
    cancelCritIfImmune,
    critRulesOf,
    predictAttack,
    resolveAttackRoll,
} from '@/lib/utils/systems-kit/battle';

/** What the client announces before the server answers: the roll against the armour class */
export function predictD20Roll({
    attacker,
    target,
    attack,
    order,
    round,
    map,
    rules,
    roll: { die, second, mode },
}: RollPrediction): RollVerdict {
    const { totalBonus, targetAC } = predictAttack(
        attacker,
        target,
        attack,
        order,
        { round, map, rules }
    );

    const r = resolveAttackRoll(
        {
            attackRoll: die,
            ...(mode === 'advantage' &&
                second !== undefined && { advantageRoll: second }),
            ...(mode === 'disadvantage' &&
                second !== undefined && { disadvantageRoll: second }),
        },
        targetAC,
        totalBonus,
        {
            critOn: critThresholdOf(rules, order, attacker.basicInfo.id),
            fumbleOn: critRulesOf(rules).fumbleOn,
        }
    );

    if (!r.crit && (r.critFail || !r.hit))
        return r.critFail ? 'critFail' : 'miss';

    // the same two rules the server applies to a hit
    const isCritical =
        r.crit ||
        autoCritsAdjacent({
            participants: order,
            attacker,
            target,
            attack,
            map,
        });

    const judged = cancelCritIfImmune(
        { isCritical },
        order,
        target.basicInfo.id
    );

    return judged.roll.isCritical ? 'crit' : 'hit';
}
