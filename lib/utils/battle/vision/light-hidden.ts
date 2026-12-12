import { isDimmed, litSees } from './lit-sees';

import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

/** Enemies no viewer can see on a dimmed map; the party's own side is always shown and no viewers (DM) hides nothing. */
export function lightHiddenIds(
    map: BattleMapConfig | null | undefined,
    participants: readonly BattleParticipant[],
    viewers: readonly BattleParticipant[]
): Set<string> {
    const eyes = viewers.filter((v) => v.battleData.position);

    if (!map || !isDimmed(map) || !eyes.length) return new Set();

    const sides = new Set(eyes.map((v) => v.basicInfo.side));

    const all = [...participants];

    const hidden = new Set<string>();

    for (const p of participants) {
        if (!p.battleData.position || sides.has(p.basicInfo.side)) continue;

        if (!eyes.some((v) => litSees(map, v, p, all))) hidden.add(p.basicInfo.id);
    }

    return hidden;
}
