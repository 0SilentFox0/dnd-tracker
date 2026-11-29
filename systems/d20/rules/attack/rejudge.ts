import { findFlags } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { getEffectiveArmorClass } from '@/lib/utils/battle/participant/helpers';
import type { RuleSystemCombat } from '@/lib/utils/rules/systems/types';

export const d20RejudgeHit: NonNullable<RuleSystemCombat['rejudgeHit']> = ({
    total,
    critical,
    fumble,
    attackerId,
    target,
    participants,
    attackerExtra,
    targetExtra,
}) => {
    const defenseValue = getEffectiveArmorClass(
        target,
        participants,
        targetExtra
    );

    const guaranteed =
        findFlags(participants, attackerId, 'guaranteedHit', attackerExtra)
            .length > 0;

    return {
        isHit: !fumble && (critical || guaranteed || total >= defenseValue),
        defenseValue,
    };
};
