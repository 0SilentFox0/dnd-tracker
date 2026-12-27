import {
    findParticipant,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import { refundUse } from '@/lib/utils/abilities/engine/core/run/usage';
import { economyOf } from '@/lib/utils/battle/economy/access';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type { PendingStrike } from '@/types/battle/checks';

/** Gives back the use and the counted reaction of a strike that will not happen */
export function refundStrike(
    ps: BattleParticipant[],
    strike: PendingStrike,
    rules: Ruleset
): BattleParticipant[] {
    const owner = findParticipant(ps, strike.ownerId);

    if (!owner) return ps;

    let next = strike.refundable
        ? refundUse(owner, strike.abilityKey, strike.ability.limits?.pool)
        : owner;

    if (strike.counted) {
        const used = next.battleData.strikeBacks ?? 0;

        // the counter set the reaction flag only if it had reached the allowed number
        const spentByCounter = used >= (strike.allowed ?? 1);

        next = {
            ...next,
            battleData: {
                ...next.battleData,
                strikeBacks: Math.max(0, used - 1),
            },
        };

        if (spentByCounter)
            next = economyOf(rules).restore(next, ['reaction']);
    }

    return replaceParticipant(ps, next);
}
