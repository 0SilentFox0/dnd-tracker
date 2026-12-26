import { pathCells, type PathLimits, type PathRules } from './path-cells';

import { cellKey, cellLine } from '@/lib/utils/battle/grid/geometry';
import { MinQueue } from '@/lib/utils/common/min-queue';
import type { GridPoint } from '@/types/battle/grid';

export const MOVE_EPS = 1e-6;

const round6 = (n: number) => Math.round(n * 1e6) / 1e6;

const DIAG = Math.SQRT2;

const DIRS = [
    [-1, -1],
    [0, -1],
    [1, -1],
    [-1, 0],
    [1, 0],
    [-1, 1],
    [0, 1],
    [1, 1],
] as const;

// Any-angle (Theta*-lite) Dijkstra: a cell costs its Euclidean distance when a straight segment from the
// start or from its predecessor's parent is clear (passable, non-difficult), else 1 / sqrt(2) steps x terrain.
export function searchSquare(
    rules: PathRules,
    { budget, target, maxCells = Infinity }: PathLimits
) {
    const { start } = rules;

    const limit = budget + MOVE_EPS;

    const cells = pathCells(rules);

    const { count, indexOf, pointOf, ground, blocked, clearLine } = cells;

    const startAt = indexOf(start.x, start.y);

    const goal = target ? indexOf(target.x, target.y) : -1;

    const g = new Float64Array(count).fill(Infinity);

    const parentOf = new Int32Array(count).fill(-1);

    const done = new Uint8Array(count);

    // The origin (index + 1) of the last straight line to the cell that met an obstacle.
    const refused = new Int32Array(count);

    const offStart = new Uint8Array(count);

    const found: number[] = [];

    const queue = new MinQueue();

    let visited = 0;

    const relax = (cell: number, from: number, cost: number) => {
        if (g[cell] === Infinity) found.push(cell);

        g[cell] = cost;
        parentOf[cell] = from;
        queue.push(cost, cell);
    };

    const gains = (cell: number, cost: number) =>
        !(cost > limit || cost >= g[cell] - MOVE_EPS);

    g[startAt] = 0;
    queue.push(0, startAt);

    while (queue.size && visited < maxCells) {
        const curAt = queue.pop();

        if (done[curAt]) continue;

        done[curAt] = 1;
        visited++;

        if (curAt === goal) break;

        const cur = pointOf(curAt);

        const grandAt = parentOf[curAt];

        const grand = grandAt >= 0 && grandAt !== startAt ? pointOf(grandAt) : null;

        for (const [dx, dy] of DIRS) {
            const x = cur.x + dx;

            const y = cur.y + dy;

            const terrain = ground(x, y);

            if (terrain === 0 || blocked(cur.x, cur.y, x, y)) continue;

            const next = indexOf(x, y);

            const step =
                g[curAt] + (dx !== 0 && dy !== 0 ? DIAG : 1) * terrain;

            if (gains(next, step)) relax(next, curAt, step);

            const viaStart = Math.hypot(x - start.x, y - start.y);

            if (!offStart[next] && gains(next, viaStart)) {
                if (clearLine(start.x, start.y, x, y))
                    relax(next, startAt, viaStart);
                else offStart[next] = 1;
            }

            if (!grand || refused[next] === grandAt + 1) continue;

            const direct = g[grandAt] + Math.hypot(x - grand.x, y - grand.y);

            if (!gains(next, direct)) continue;

            if (clearLine(grand.x, grand.y, x, y)) relax(next, grandAt, direct);
            else refused[next] = grandAt + 1;
        }
    }

    const cost = new Map<string, number>();

    const parent = new Map<string, GridPoint>();

    for (const cell of found) {
        const point = pointOf(cell);

        const key = cellKey(point);

        parent.set(key, pointOf(parentOf[cell]));

        if (cells.free(point.x, point.y)) cost.set(key, round6(g[cell]));
    }

    return { cost, parent };
}

export function expandSegments(
    chain: GridPoint[],
    start: GridPoint
): GridPoint[] {
    const out: GridPoint[] = [];

    let prev = start;

    for (const cell of chain) {
        const line = cellLine(prev, cell);

        out.push(...(line.length > 1 ? line.slice(1) : [cell]));

        prev = cell;
    }

    return out;
}
