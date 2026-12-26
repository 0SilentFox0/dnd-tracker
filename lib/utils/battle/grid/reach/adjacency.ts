import { cellDistance, gridOf } from '@/lib/utils/battle/grid/geometry';
import { edgeBlocks, wallsOf } from '@/lib/utils/battle/grid/obstacles/edges';
import { cellsOf, isAdjacent, isMeasurable, participantDistance } from '@/lib/utils/battle/grid/occupancy';
import { offMapOf } from '@/lib/utils/battle/participant/presence/off-map';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';

export function cellsAdjacentOnMap(
    map: BattleMapConfig | null | undefined,
    aCells: GridPoint[],
    bCells: GridPoint[]
): boolean {
    const walled = !!map && wallsOf(map).size > 0;

    const grid = gridOf(map);

    return aCells.some((from) =>
        bCells.some(
            (to) =>
                cellDistance(from, to, grid) <= 1 &&
                (!walled || !edgeBlocks(map, from, to, 'sight'))
        )
    );
}

export function isAdjacentOnMap(
    map: BattleMapConfig | null | undefined,
    a: BattleParticipant,
    b: BattleParticipant
): boolean {
    const grid = gridOf(map);

    return (
        isAdjacent(a, b, grid) &&
        cellsAdjacentOnMap(map, cellsOf(a, grid), cellsOf(b, grid))
    );
}

/** Adjacent on the grid; ethereal pairs by their cells; a swallowed creature and its host always; unplaced counts as in reach. */
export function isAdjacentInPlay(
    map: BattleMapConfig | null | undefined,
    a: BattleParticipant,
    b: BattleParticipant
): boolean {
    if (!map) return true;

    if (offMapOf(a)?.mode === 'engulfed' || offMapOf(b)?.mode === 'engulfed')
        return true;

    if (!isMeasurable(a) || !isMeasurable(b)) return true;

    const grid = gridOf(map);

    return (
        participantDistance(a, b, grid) <= 1 &&
        cellsAdjacentOnMap(map, cellsOf(a, grid), cellsOf(b, grid))
    );
}

export const adjacencyOf =
    (map: BattleMapConfig | null | undefined) =>
    (a: BattleParticipant, b: BattleParticipant): boolean =>
        isAdjacentOnMap(map, a, b);
