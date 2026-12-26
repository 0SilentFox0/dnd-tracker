import { mazeBudgetLeft, mazeReachable } from './movement';

import { parseCellKey } from '@/lib/utils/battle/grid/geometry';
import { mazeGridOf } from '@/lib/utils/battle/modes/maze/grid';
import type {
    ModeEngineHooks,
    ModeMoveZone,
} from '@/lib/utils/battle/modes/types';

export const mazeMoveZone: NonNullable<
    ModeEngineHooks<unknown>['moveZone']
> = ({ map, seen, mover, view }): ModeMoveZone => {
    const grid = mazeGridOf(map);

    const zone: ModeMoveZone = { steps: new Map(), marks: new Map() };

    if (!grid || grid.maze.dark) return zone;

    if (!grid.maze.exit && !grid.maze.exitUnseen) return zone;

    const reach = mazeReachable(grid, {
        participants: seen,
        mover,
        budget: mazeBudgetLeft(mover),
        limit: view?.cells ?? undefined,
    });

    for (const [key, { cost }] of reach) {
        zone.steps.set(key, { anchor: parseCellKey(key), cost });
        zone.marks.set(key, cost);
    }

    return zone;
};
