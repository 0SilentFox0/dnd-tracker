import { isAirborne } from '@/lib/utils/abilities/engine/core/participants';
import {
    blockedSet,
    cellKey,
    cellLine,
    closestCell,
    gridOf,
    impassableSet,
    inBounds,
} from '@/lib/utils/battle/grid/geometry';
import { edgeBlocks } from '@/lib/utils/battle/grid/obstacles/edges';
import { bothOnMap, cellsOf, occupiedBy } from '@/lib/utils/battle/grid/occupancy';
import { modeLineBlocked } from '@/lib/utils/battle/modes/engine';
import { isUp } from '@/lib/utils/battle/participant/state';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';

export interface LineOfFire {
    blocked: boolean;
    wallBlocked: boolean;
    cells: string[];
}

const CLEAR: LineOfFire = { blocked: false, wallBlocked: false, cells: [] };

export function lineOfFire(
    map: BattleMapConfig | null | undefined,
    participants: BattleParticipant[],
    shooter: BattleParticipant,
    target: BattleParticipant
): LineOfFire {
    if (!bothOnMap(map, shooter, target)) return CLEAR;

    const grid = gridOf(map);

    const from = cellsOf(shooter, grid);

    const to = cellsOf(target, grid);

    const start = closestCell(from, to, grid);

    const line = cellLine(start, closestCell(to, [start], grid), grid);

    const own = new Set([...from, ...to].map(cellKey));

    const others = participants.filter(
        (p) =>
            p.basicInfo.id !== shooter.basicInfo.id &&
            p.basicInfo.id !== target.basicInfo.id
    );

    const occupied = occupiedBy(others, (p) => isUp(p) && !isAirborne(p), grid);

    const blocked = blockedSet(map);

    const impassable = impassableSet(map);

    const cells = line
        .filter((c) => {
            const key = cellKey(c);

            if (own.has(key)) return false;

            return (
                !inBounds(map, c) ||
                blocked.has(key) ||
                impassable.has(key) ||
                occupied.has(key)
            );
        })
        .map(cellKey);

    const wallBlocked =
        line.some(
            (c, i) => i > 0 && edgeBlocks(map, line[i - 1], c, 'fire')
        ) ||
        line.some(
            (c) => !own.has(cellKey(c)) && map.terrain?.[cellKey(c)]?.blocksFire
        );

    return {
        blocked: cells.length > 0 || modeLineBlocked(map, line),
        wallBlocked,
        cells,
    };
}

const COVER_AC = { half: 2, threeQuarters: 5 } as const;

export function coverAcBonus(
    map: BattleMapConfig | null | undefined,
    from: GridPoint[],
    to: GridPoint[]
): 0 | 2 | 5 {
    if (!map?.terrain || from.length === 0 || to.length === 0) return 0;

    const grid = gridOf(map);

    const start = closestCell(from, to, grid);

    const own = new Set(from.map(cellKey));

    let best: 0 | 2 | 5 = 0;

    for (const c of cellLine(start, closestCell(to, [start], grid), grid)) {
        const cover = own.has(cellKey(c)) ? undefined : map.terrain[cellKey(c)]?.cover;

        if (cover && COVER_AC[cover] > best) best = COVER_AC[cover];
    }

    return best;
}

export function coverBetween(
    map: BattleMapConfig | null | undefined,
    attacker: BattleParticipant,
    target: BattleParticipant
): 0 | 2 | 5 {
    if (!bothOnMap(map, attacker, target)) return 0;

    const grid = gridOf(map);

    return coverAcBonus(map, cellsOf(attacker, grid), cellsOf(target, grid));
}

/** Cells in the way of a shot that halve its damage; null when the line is free or terrain cover already raises the target's AC */
export function shotObstacle(
    map: BattleMapConfig | null | undefined,
    participants: BattleParticipant[],
    shooter: BattleParticipant,
    target: BattleParticipant
): string[] | null {
    if (coverBetween(map, shooter, target)) return null;

    const { blocked, cells } = lineOfFire(map, participants, shooter, target);

    return blocked ? cells : null;
}
