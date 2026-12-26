import { cellDistance, gridOf } from '@/lib/utils/battle/grid/geometry';
import {
    fits,
    footprintSizeOf,
    nearestStandable,
    occupiedBy,
} from '@/lib/utils/battle/grid/occupancy';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';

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

/** Prefers a free cell within `cells` of the anchor (a regurgitated creature lands near its host); falls back to the plain return when none is that close. */
export function returnCellWithin(
    map: BattleMapConfig,
    participants: BattleParticipant[],
    p: BattleParticipant,
    anchor: GridPoint,
    cells: number
): GridPoint {
    const near = nearestStandable(map, participants, p, anchor);

    if (near && cellDistance(near, anchor, gridOf(map)) <= cells) return near;

    return returnCell(map, participants, p, anchor);
}
