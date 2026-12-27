import { flySpeed } from './movement-modes';

import { EffectMarker } from '@/lib/constants/battle';
import { statWithModifiers } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { actionRulesOf } from '@/lib/utils/battle/economy/rules';
import { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
import { hasEffectMarker } from '@/lib/utils/battle/participant/state';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

export function baseMovement(p: BattleParticipant, rules: Ruleset): number {
    if (hasEffectMarker(p, EffectMarker.IMMOBILIZED)) return 0;

    const speed = statWithModifiers(
        [p],
        p.basicInfo.id,
        'speed',
        Math.max(p.combatStats.speed, flySpeed(p))
    );

    return Math.max(0, Math.floor(speed / cellFeetOf(rules)));
}

/** Moving takes actions of the turn: each bought move gives one speed */
export const movePriced = (rules: Ruleset): boolean =>
    !!actionRulesOf(rules)?.costs.move?.amount;

export function movementBudget(p: BattleParticipant, rules: Ruleset): number {
    const moves =
        movePriced(rules) && !p.battleData.forcedAction
            ? (p.battleData.actionBudget?.uses?.move ?? 0)
            : 1;

    return baseMovement(p, rules) * moves + (p.battleData.extraMovement ?? 0);
}

export function remainingMovement(
    p: BattleParticipant,
    rules: Ruleset
): number {
    return Math.max(
        0,
        movementBudget(p, rules) - (p.battleData.movementUsed ?? 0)
    );
}
