import {
    type FogContext,
    type FogSight,
    fogSightOfPlayers,
} from './participant-visibility';

import { ParticipantSide } from '@/lib/constants/battle';
import { cellKey, gridOf } from '@/lib/utils/battle/grid/geometry';
import { cellsOf } from '@/lib/utils/battle/grid/occupancy';
import { modeUnseenIds } from '@/lib/utils/battle/modes/engine';
import { hasMapMode } from '@/lib/utils/battle/modes/registry';
import { lightEmitters } from '@/lib/utils/battle/vision/emitters';
import { isUnseenInvisible } from '@/lib/utils/battle/vision/invisible';
import { lightAt, type LightSource } from '@/lib/utils/battle/vision/light';
import { lightHiddenIds } from '@/lib/utils/battle/vision/light-hidden';
import { lightSourcesOf } from '@/lib/utils/battle/vision/light-sources';
import { playerIdsOf } from '@/lib/utils/battle/vision/lookers';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle-grid';

export interface PartySight extends FogSight {
    /** Those of `hiddenIds` hidden by invisibility alone: a player may still strike at them */
    invisibleIds: ReadonlySet<string>;
    /** Those the players see in the light of a carrier among `hiddenIds` alone */
    litUnseenIds: ReadonlySet<string>;
}

const NOBODY: ReadonlySet<string> = new Set();

function litByUnseen(
    map: BattleMapConfig,
    participants: BattleParticipant[],
    hiddenIds: ReadonlySet<string>
): ReadonlySet<string> {
    if (map.ambientLight !== 'darkness' || !hiddenIds.size) return NOBODY;

    const [unseen, seen] = [true, false].map((hides) =>
        participants.filter((p) => hiddenIds.has(p.basicInfo.id) === hides)
    );

    const hidden = lightEmitters(unseen, map);

    if (!hidden.length) return NOBODY;

    const shown = lightSourcesOf(map, seen);

    const lit = (sources: LightSource[], cell: GridPoint) =>
        lightAt(map, sources, cellKey(cell)).level !== 'darkness';

    return new Set(
        participants
            .filter(
                (p) =>
                    // without a map mode the allies are known in any light
                    (hasMapMode(map) ||
                        p.basicInfo.side !== ParticipantSide.ALLY) &&
                    p.battleData.position &&
                    !hiddenIds.has(p.basicInfo.id) &&
                    cellsOf(p, gridOf(map)).some(
                        (cell) => lit(hidden, cell) && !lit(shown, cell)
                    )
            )
            .map((p) => p.basicInfo.id)
    );
}

/** What the players see together, by the rules their clients draw with: fog, darkness, map mode, invisibility. The server sends them no place of `hiddenIds`; with nobody of the party standing the fog, the dark and a mode hide every enemy. */
export function partySightOf(
    ctx: FogContext,
    participants: BattleParticipant[]
): PartySight {
    const {
        hiddenIds: fogged,
        visible,
        mode,
    } = fogSightOfPlayers(ctx, participants);

    const { map, dmUserIds } = ctx;

    const hiddenIds = new Set(fogged);

    const invisibleIds = new Set<string>();

    if (!map)
        return {
            hiddenIds,
            invisibleIds,
            litUnseenIds: NOBODY,
            visible,
            mode,
        };

    const userIds = playerIdsOf(participants, dmUserIds);

    const inDark = lightHiddenIds(map, participants, {
        userIds,
        shareAllies: true,
        dmUserIds,
    });

    const unseen = modeUnseenIds(map, participants, userIds);

    for (const p of participants) {
        const { id, side, controlledBy } = p.basicInfo;

        if (
            side === ParticipantSide.ALLY ||
            userIds.includes(controlledBy) ||
            !p.battleData.position ||
            hiddenIds.has(id)
        )
            continue;

        if (inDark.has(id) || unseen.has(id)) hiddenIds.add(id);
        else if (isUnseenInvisible(p, participants)) {
            hiddenIds.add(id);
            invisibleIds.add(id);
        }
    }

    return {
        hiddenIds,
        invisibleIds,
        litUnseenIds: litByUnseen(map, participants, hiddenIds),
        visible,
        mode,
    };
}
