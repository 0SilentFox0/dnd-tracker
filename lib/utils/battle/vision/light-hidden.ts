import { sightEnvOf } from './light-sources';
import { isDimmed, litSees } from './lit-sees';
import { type Lookers, lookersOf, sidesOf, standsOnMap } from './lookers';

import { ParticipantSide } from '@/lib/constants/battle';
import { hasMapMode } from '@/lib/utils/battle/modes/registry';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

/** The creatures `lookers` see through, and the sides whose place they know anyway */
function eyesOf(participants: readonly BattleParticipant[], lookers: Lookers) {
    const { userIds, sides } = lookersOf(participants, lookers);

    return {
        eyes: participants.filter(
            (p) =>
                standsOnMap(p) &&
                (userIds.includes(p.basicInfo.controlledBy) ||
                    sides.has(p.basicInfo.side))
        ),
        known: new Set([
            ParticipantSide.ALLY,
            ...sides,
            ...sidesOf(participants, userIds),
        ]),
    };
}

/** Enemies the lookers do not see on a dimmed map, all of them when nobody of the party stands; null is the DM, who sees everybody. A map mode owns its own visibility. */
export function lightHiddenIds(
    map: BattleMapConfig | null | undefined,
    participants: readonly BattleParticipant[],
    lookers: Lookers | null,
    cellFeet: number
): Set<string> {
    if (!lookers || !map || !isDimmed(map) || hasMapMode(map)) return new Set();

    const { eyes, known } = eyesOf(participants, lookers);

    const env = sightEnvOf(map, [...participants], cellFeet);

    return new Set(
        participants
            .filter(
                (p) =>
                    p.battleData.position &&
                    !known.has(p.basicInfo.side) &&
                    !lookers.userIds.includes(p.basicInfo.controlledBy) &&
                    !eyes.some((v) => litSees(map, v, p, cellFeet, env))
            )
            .map((p) => p.basicInfo.id)
    );
}
