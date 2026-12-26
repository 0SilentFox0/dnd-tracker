import {
    cellDistance,
    cellKey,
    cellLine,
    inBounds,
} from '@/lib/utils/battle/grid/geometry';
import { MAZE_VISION_RANGE } from '@/lib/utils/battle/modes/maze/constants';
import { DIR_VECTORS } from '@/lib/utils/battle/modes/maze/direction';
import { fogSet, type MazeGrid } from '@/lib/utils/battle/modes/maze/grid';
import { canStep, mazeNeighbors, wallSet } from '@/lib/utils/battle/modes/maze/walls';
import { torchReachOf } from '@/lib/utils/battle/vision/torch';
import type { BattleParticipant } from '@/types/battle';
import type { Direction8, GridPoint, MazeConfig } from '@/types/battle/grid';

export interface Viewpoint {
    position: GridPoint;
    facing: Direction8;
}

const CONE_EPS = 1e-9;

const HALF_CONE_COS = Math.SQRT1_2;

export function lineClear(grid: MazeGrid, a: GridPoint, b: GridPoint): boolean {
    const walls = wallSet(grid.maze);

    const line = cellLine(a, b);

    for (let i = 1; i < line.length; i++) {
        if (!canStep(grid, walls, line[i - 1], line[i])) return false;
    }

    return true;
}

function inCone(from: Viewpoint, dx: number, dy: number): boolean {
    const f = DIR_VECTORS[from.facing];

    const cos =
        (dx * f.x + dy * f.y) / (Math.hypot(dx, dy) * Math.hypot(f.x, f.y));

    return cos >= HALF_CONE_COS - CONE_EPS;
}

const visionCache = new WeakMap<MazeConfig, Map<string, ReadonlySet<string>>>();

export function mazeVision(
    grid: MazeGrid,
    from: Viewpoint
): ReadonlySet<string> {
    let byView = visionCache.get(grid.maze);

    if (!byView) {
        byView = new Map();
        visionCache.set(grid.maze, byView);
    }

    const key = `${grid.cols}:${grid.rows}:${cellKey(from.position)}:${from.facing}`;

    let vision = byView.get(key);

    if (!vision) {
        vision = computeVision(grid, from);
        byView.set(key, vision);
    }

    return vision;
}

function computeVision(grid: MazeGrid, from: Viewpoint): ReadonlySet<string> {
    const { position } = from;

    const out = new Set<string>([cellKey(position)]);

    const walls = wallSet(grid.maze);

    for (const n of mazeNeighbors(grid, walls, position)) out.add(cellKey(n));

    if (fogSet(grid.maze).has(cellKey(position))) return out;

    for (let dy = -MAZE_VISION_RANGE; dy <= MAZE_VISION_RANGE; dy++) {
        for (let dx = -MAZE_VISION_RANGE; dx <= MAZE_VISION_RANGE; dx++) {
            if ((dx === 0 && dy === 0) || !inCone(from, dx, dy)) continue;

            const cell = { x: position.x + dx, y: position.y + dy };

            if (inBounds(grid, cell) && lineClear(grid, position, cell))
                out.add(cellKey(cell));
        }
    }

    return out;
}

export function seesParticipant(
    grid: MazeGrid,
    vision: ReadonlySet<string>,
    from: GridPoint,
    target: GridPoint
): boolean {
    const key = cellKey(target);

    if (!vision.has(key)) return false;

    return !fogSet(grid.maze).has(key) || cellDistance(from, target) <= 1;
}

/** A character's own torch: the target is within its radius on a clear line, in any direction, unless fog hides it. Not part of `mazeVision`, so awareness is unchanged. */
export function torchSees(
    grid: MazeGrid,
    viewer: BattleParticipant,
    target: GridPoint
): boolean {
    const from = viewer.battleData.position;

    if (
        !from ||
        cellDistance(from, target) > torchReachOf(viewer) ||
        fogSet(grid.maze).has(cellKey(from))
    )
        return false;

    if (fogSet(grid.maze).has(cellKey(target)) && cellDistance(from, target) > 1)
        return false;

    return lineClear(grid, from, target);
}

export function viewpointOf(p: BattleParticipant): Viewpoint | null {
    const { position, facing } = p.battleData;

    return position ? { position, facing: facing ?? 's' } : null;
}

export function unionVision(
    grid: MazeGrid,
    viewers: Viewpoint[]
): ReadonlySet<string> {
    const out = new Set<string>();

    for (const v of viewers)
        for (const key of mazeVision(grid, v)) out.add(key);

    return out;
}
