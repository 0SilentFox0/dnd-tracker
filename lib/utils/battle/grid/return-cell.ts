import { gridOf } from './geometry';
import {
    fits,
    footprintSizeOf,
    nearestStandable,
    occupiedBy,
} from './occupancy';

import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle-grid';

/** The anchor if the footprint fits there, else the nearest free cell; never overlaps another creature. */
export function returnCell(
    map: BattleMapConfig,
    participants: BattleParticipant[],
    p: BattleParticipant,
    anchor: GridPoint
): GridPoint {
    const grid = gridOf(map);

    const others = occupiedBy(
        participants,
        (o) => o.basicInfo.id !== p.basicInfo.id,
        grid
    );

    if (fits(map, anchor, footprintSizeOf(p, grid), others)) return anchor;

    return nearestStandable(map, participants, p, anchor) ?? anchor;
}
