import {
    findParticipant,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import { refundUse } from '@/lib/utils/abilities/engine/core/run/usage';
import type { BattleParticipant } from '@/types/battle';
import type { PendingStrike } from '@/types/battle/checks';

/** Gives back the use and the counted reaction of a strike that will not happen */
export function refundStrike(
    ps: BattleParticipant[],
    strike: PendingStrike
): BattleParticipant[] {
    const owner = findParticipant(ps, strike.ownerId);

    if (!owner) return ps;

    let next = strike.refundable
        ? refundUse(owner, strike.abilityKey, strike.ability.limits?.pool)
        : owner;

    if (strike.counted)
        next = {
            ...next,
            battleData: {
                ...next.battleData,
                strikeBacks: Math.max(0, (next.battleData.strikeBacks ?? 0) - 1),
            },
            actionFlags: { ...next.actionFlags, hasUsedReaction: false },
        };

    return replaceParticipant(ps, next);
}
