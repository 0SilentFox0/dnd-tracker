import { allCells, cellKey } from '@/lib/utils/battle/grid/geometry';
import { shapeCells } from '@/lib/utils/battle/modes/maze/generation/shape';
import type {
    BattleMapConfig,
    GridPoint,
    MazeConfig,
} from '@/types/battle/grid';

export type GridSize = {
    cols: number;
    rows: number;
    inside?: ReadonlySet<string> | null;
};

export const inShape = (grid: GridSize, p: GridPoint): boolean =>
    !grid.inside || grid.inside.has(cellKey(p));

export function mazeCells(grid: GridSize): GridPoint[] {
    return allCells(grid).filter((p) => inShape(grid, p));
}

export interface MazeGrid extends GridSize {
    maze: MazeConfig;
    blocked?: string[];
}

export function mazeGridOf(
    map: BattleMapConfig | null | undefined
): MazeGrid | null {
    if (!map?.maze) return null;

    const inside = shapeCells(map.maze.shape, map.cols, map.rows);

    return {
        cols: map.cols,
        rows: map.rows,
        ...(inside ? { inside } : {}),
        ...(map.blocked ? { blocked: map.blocked } : {}),
        maze: map.maze,
    };
}

const EMPTY_SET: ReadonlySet<string> = new Set();

const fogCache = new WeakMap<string[], Set<string>>();

export function fogSet(maze: Pick<MazeConfig, 'fog'>): ReadonlySet<string> {
    const list = maze.fog;

    if (!list?.length) return EMPTY_SET;

    let set = fogCache.get(list);

    if (!set) {
        set = new Set(list);
        fogCache.set(list, set);
    }

    return set;
}
