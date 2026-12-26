import { allReachExit, nearestByPath } from './connectivity';
import { type Rng, shuffled } from './rng';

import { cellDistance, cellKey } from '@/lib/utils/battle/grid/geometry';
import { MAZE_SCATTER_MIN_GAP } from '@/lib/utils/battle/modes/maze/constants';
import { featureKeys } from '@/lib/utils/battle/modes/maze/features';
import { mazeCells,type MazeGrid } from '@/lib/utils/battle/modes/maze/grid';
import { MAZE_TEXTS } from '@/lib/utils/battle/modes/maze/texts';
import { isStartCell } from '@/lib/utils/battle/modes/maze/walls';
import type { GridPoint } from '@/types/battle/grid';

const SCATTER_ATTEMPTS = 20;

const MIN_DISTANCE = MAZE_SCATTER_MIN_GAP + 1;

const freeCells = (grid: MazeGrid): GridPoint[] => {
    const features = featureKeys(grid.maze);

    return mazeCells(grid).filter((p) => !features.has(cellKey(p)));
};

export function scatterStarts(
    grid: MazeGrid,
    heroes: string[],
    rnd: Rng
): Record<string, GridPoint> | null {
    const free = freeCells(grid);

    const zone = shuffled(
        rnd,
        free.filter((p) => isStartCell(grid, p))
    );

    const { starts = [] } = grid.maze;

    const cells =
        zone.length >= heroes.length || !starts.length
            ? zone
            : [
                  ...zone,
                  ...nearestByPath(
                      grid,
                      starts,
                      free.filter((p) => !isStartCell(grid, p))
                  ),
              ];

    if (cells.length < heroes.length) return null;

    return Object.fromEntries(heroes.map((id, i) => [id, cells[i]]));
}

export interface FreeStartsArgs {
    heroIds: string[];
    others: GridPoint[];
    mustReachExit?: boolean;
}

export function scatterFreeStarts(
    grid: MazeGrid,
    { heroIds, others, mustReachExit = false }: FreeStartsArgs,
    rnd: Rng
): { starts: Record<string, GridPoint> } | { error: string } {
    const taken = new Set(others.map(cellKey));

    for (let attempt = 0; attempt < SCATTER_ATTEMPTS; attempt++) {
        const starts = scatterStarts(grid, heroIds, rnd);

        if (!starts) return { error: MAZE_TEXTS.scatterNoRoom };

        if (Object.values(starts).some((c) => taken.has(cellKey(c)))) continue;

        if (
            mustReachExit &&
            !allReachExit(grid, [...others, ...Object.values(starts)])
        )
            continue;

        return { starts };
    }

    return {
        error: mustReachExit ? MAZE_TEXTS.walledIn : MAZE_TEXTS.scatterNoRoom,
    };
}

export function scatterAll(
    grid: MazeGrid,
    ids: string[],
    rnd: Rng
): Record<string, GridPoint> | null {
    const free = freeCells(grid);

    if (free.length < ids.length) return null;

    for (let attempt = 0; attempt < SCATTER_ATTEMPTS; attempt++) {
        const chosen: GridPoint[] = [];

        for (const p of shuffled(rnd, free)) {
            if (chosen.length === ids.length) break;

            if (chosen.every((c) => cellDistance(c, p) >= MIN_DISTANCE))
                chosen.push(p);
        }

        if (chosen.length === ids.length)
            return Object.fromEntries(ids.map((id, i) => [id, chosen[i]]));
    }

    return null;
}
