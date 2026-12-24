import { AttackType } from '@/lib/constants/battle';
import { findFlags } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import {
    findParticipant,
    isActive,
    isDying,
} from '@/lib/utils/abilities/engine/core/participants';
import { applyRawHeal } from '@/lib/utils/abilities/engine/effects/hp';
import type { Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';

export function applyVampirism(
    participants: BattleParticipant[],
    attackerId: string,
    totalFinalDamage: number,
    attackType: string,
    rules: Ruleset
): { updatedAttacker: BattleParticipant | null; vampirismHeal: number } {
    const attacker = findParticipant(participants, attackerId);

    const isMeleeOrRanged =
        attackType === AttackType.MELEE || attackType === AttackType.RANGED;

    // thorns may have felled the attacker first: only a dying hero still comes round
    if (
        !attacker ||
        !(isActive(attacker) || isDying(attacker)) ||
        totalFinalDamage <= 0 ||
        !isMeleeOrRanged
    )
        return { updatedAttacker: null, vampirismHeal: 0 };

    const percent = findFlags(participants, attackerId, 'lifesteal').reduce(
        (sum, f) => sum + f.percent,
        0
    );

    const heal = Math.floor((totalFinalDamage * percent) / 100);

    const { participant, healed } = applyRawHeal(
        attacker,
        heal,
        ruleSystemOf(rules).combat.onRevived
    );

    if (healed <= 0) return { updatedAttacker: null, vampirismHeal: 0 };

    return { updatedAttacker: participant, vampirismHeal: healed };
}
