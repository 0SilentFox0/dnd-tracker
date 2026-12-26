import { hasTalent } from '../../traits/talents';

import {
    isActive,
    isAdjacentOnMap,
    type Ruleset,
} from '@/lib/utils/battle/kit';
import {
    engagedFoes,
    engagementJournal,
} from '@/systems/wfrp/rules/combat/movement/engagement';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

type MapCfg = BattleMapConfig | null | undefined;

/** Drilled allies standing next to `p` */
export const drilledNeighbours = (
    p: BattleParticipant,
    participants: BattleParticipant[],
    map: MapCfg
): BattleParticipant[] =>
    participants.filter(
        (a) =>
            a.basicInfo.id !== p.basicInfo.id &&
            a.basicInfo.side === p.basicInfo.side &&
            isActive(a) &&
            hasTalent(a, 'drilled') &&
            isAdjacentOnMap(map, a, p)
    );

/** Drilled: every foe engaging `p` is also engaged by an adjacent drilled ally, so `p` may Disengage without a test */
export function drilledCovers(
    p: BattleParticipant,
    foes: BattleParticipant[],
    participants: BattleParticipant[],
    map: MapCfg,
    rules?: Ruleset
): boolean {
    const journal = engagementJournal(rules);

    const guards = drilledNeighbours(p, participants, map);

    return (
        foes.length > 0 &&
        foes.every((f) =>
            guards.some((g) =>
                engagedFoes(g, participants, map, journal).some(
                    (e) => e.basicInfo.id === f.basicInfo.id
                )
            )
        )
    );
}
