import { lineClear } from './vision';

import { cellKey } from '@/lib/utils/battle/grid/geometry';
import { lightsOf } from '@/lib/utils/battle/look/lights';
import { type MazeGrid } from '@/lib/utils/battle/modes/maze/grid';
import type { CanSeeScene } from '@/lib/utils/battle/vision/can-see';
import { lightEmitters } from '@/lib/utils/battle/vision/emitters';
import { hasLightData } from '@/lib/utils/battle/vision/sight';
import type { BattleParticipant } from '@/types/battle';
import type {
    BattleMapConfig,
    GridPoint,
    MapLight,
    MazeConfig,
} from '@/types/battle/grid';

/** Lamps from `look.lights` plus auto lights from emissive floor cells (lava). */
export const mazeLightSources = (grid: MazeGrid): readonly MapLight[] =>
    lightsOf({
        cols: grid.cols,
        rows: grid.rows,
        maze: grid.maze,
        blocked: grid.blocked,
    });

const litCache = new WeakMap<MazeConfig, ReadonlySet<string>>();

/** Cells reached by any static light, walls blocking; cached per maze object. */
export function mazeLitCells(grid: MazeGrid): ReadonlySet<string> {
    const cached = litCache.get(grid.maze);

    if (cached) return cached;

    const lit = new Set<string>();

    for (const l of mazeLightSources(grid)) {
        const origin: GridPoint = { x: l.x, y: l.y };

        const r = Math.ceil(l.radius);

        for (let dy = -r; dy <= r; dy++)
            for (let dx = -r; dx <= r; dx++) {
                const cell = { x: l.x + dx, y: l.y + dy };

                if (
                    dx * dx + dy * dy > l.radius * l.radius ||
                    cell.x < 0 ||
                    cell.y < 0 ||
                    cell.x >= grid.cols ||
                    cell.y >= grid.rows ||
                    lit.has(cellKey(cell))
                )
                    continue;

                if (lineClear(grid, origin, cell)) lit.add(cellKey(cell));
            }
    }

    litCache.set(grid.maze, lit);

    return lit;
}

export function mazeLitScene(
    map: BattleMapConfig | null | undefined,
    grid: MazeGrid,
    participants: BattleParticipant[],
    cellFeet: number
): CanSeeScene {
    const lit = mazeLitCells(grid);

    return {
        map,
        participants,
        cellFeet,
        emitters: hasLightData(map) ? lightEmitters(participants, map) : [],
        staticLit: (c) => lit.has(cellKey(c)),
    };
}
