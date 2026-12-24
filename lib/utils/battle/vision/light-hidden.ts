import { isDimmed, litSees } from './lit-sees';
import { type Lookers, lookersOf, standsOnMap } from './lookers';
import { sightEnvOf } from './sight';

import { ParticipantSide } from '@/lib/constants/battle';
import { hasMapMode } from '@/lib/utils/battle/modes/registry';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

/** The creatures `lookers` see through, and the sides whose place they know anyway */
function eyesOf(participants: readonly BattleParticipant[], lookers: Lookers) {
    const { userIds, shareAllies } = lookersOf(participants, lookers);

    const own = participants.filter((p) =>
        userIds.includes(p.basicInfo.controlledBy)
    );

    // a fallen hero still has allies, a fallen enemy a player was given has not
    const sides = new Set(
        own
            .filter(
                (p) =>
                    p.basicInfo.side === ParticipantSide.ALLY || standsOnMap(p)
            )
            .map((p) => p.basicInfo.side)
    );

    const eyes = (
        shareAllies
            ? participants.filter((p) => sides.has(p.basicInfo.side))
            : own
    ).filter(standsOnMap);

    return { eyes, known: sides.add(ParticipantSide.ALLY) };
}

/** Enemies the lookers do not see on a dimmed map, all of them when nobody of the party stands; null is the DM, who sees everybody. A map mode owns its own visibility. */
export function lightHiddenIds(
    map: BattleMapConfig | null | undefined,
    participants: readonly BattleParticipant[],
    lookers: Lookers | null
): Set<string> {
    if (!lookers || !map || !isDimmed(map) || hasMapMode(map)) return new Set();

    const { eyes, known } = eyesOf(participants, lookers);

    const env = sightEnvOf(map, [...participants]);

    return new Set(
        participants
            .filter(
                (p) =>
                    p.battleData.position &&
                    !known.has(p.basicInfo.side) &&
                    !lookers.userIds.includes(p.basicInfo.controlledBy) &&
                    !eyes.some((v) => litSees(map, v, p, env))
            )
            .map((p) => p.basicInfo.id)
    );
}
