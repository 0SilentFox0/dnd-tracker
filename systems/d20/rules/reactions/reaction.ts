import { D20_REACH } from '../attack/ability';

import { AttackType, EffectMarker } from '@/lib/constants/battle';
import {
    actionReason,
    attackKindOf,
    canPay,
    hasCondition,
    hasEffectMarker,
    isActive,
    type Ruleset,
} from '@/lib/utils/battle/kit';
import { getDisabledAttackKinds } from '@/lib/utils/systems-kit/battle';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

export function reactionBlocker(
    p: BattleParticipant,
    rules: Ruleset
): LogLine | null {
    if (!canPay(p, { kind: 'reaction' }, rules))
        return actionReason('reactionUsed');

    return !isActive(p) ||
        hasCondition(p, 'incapacitated') ||
        hasEffectMarker(p, EffectMarker.NO_REACTION)
        ? actionReason('cannotReact')
        : null;
}

export const canReact = (p: BattleParticipant, rules: Ruleset) =>
    reactionBlocker(p, rules) === null;

export function pickMeleeAttack(p: BattleParticipant): BattleAttack | null {
    if (getDisabledAttackKinds(p).melee) return null;

    let best: BattleAttack | null = null;

    let bestReach = 0;

    for (const a of p.battleData.attacks) {
        if (a.hand === 'off' || attackKindOf(a.type) !== AttackType.MELEE)
            continue;

        const reach = a.reachCells || D20_REACH.meleeCells(p, a);

        if (reach > bestReach) {
            best = a;
            bestReach = reach;
        }
    }

    return best;
}
