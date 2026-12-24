import { isDimmed, litSees } from './lit-sees';
import { sightEnvOf } from './sight';

import { isFallen } from '@/lib/utils/battle/grid/occupancy';
import { hasMapMode } from '@/lib/utils/battle/modes/registry';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

/** The creatures the players `userIds` look through: their own ones that stand on the map, with `shareAllies` their whole side. */
export function lightViewersOf(
    participants: readonly BattleParticipant[],
    userIds: readonly (string | null)[],
    shareAllies = false
): BattleParticipant[] {
    const own = new Set(
        participants.filter((p) => userIds.includes(p.basicInfo.controlledBy))
    );

    const sides = new Set(
        shareAllies ? [...own].map((p) => p.basicInfo.side) : []
    );

    return participants.filter(
        (p) =>
            !!p.battleData.position &&
            !p.battleData.reserved &&
            !p.battleData.escaped &&
            !isFallen(p) &&
            (own.has(p) || sides.has(p.basicInfo.side))
    );
}

/** Enemies no viewer can see on a dimmed map; the party's own side is always shown and no viewers (DM) hides nothing; a map mode owns its own visibility. */
export function lightHiddenIds(
    map: BattleMapConfig | null | undefined,
    participants: readonly BattleParticipant[],
    viewers: readonly BattleParticipant[]
): Set<string> {
    if (!map || !isDimmed(map) || hasMapMode(map)) return new Set();

    const eyes = viewers.filter((v) => v.battleData.position);

    if (!eyes.length) return new Set();

    const sides = new Set(eyes.map((v) => v.basicInfo.side));

    const env = sightEnvOf(map, [...participants]);

    const hidden = new Set<string>();

    for (const p of participants) {
        if (!p.battleData.position || sides.has(p.basicInfo.side)) continue;

        if (!eyes.some((v) => litSees(map, v, p, env))) hidden.add(p.basicInfo.id);
    }

    return hidden;
}
