import { cellKey, cellLine } from './geometry';

import type { GridPoint } from '@/types/battle-grid';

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

export interface SquareSearchInput {
    start: GridPoint;
    budget: number;
    passable: (anchor: GridPoint) => boolean;
    standable: (anchor: GridPoint) => boolean;
    stepCost: (anchor: GridPoint) => number;
    stepBlocked: (from: GridPoint, to: GridPoint) => boolean;
}

// Any-angle (Theta*-lite) Dijkstra: a cell costs its Euclidean distance when a straight segment from the
// start or from its predecessor's parent is clear (passable, non-difficult), else 1 / sqrt(2) steps x terrain.
export function searchSquare(input: SquareSearchInput): {
    cost: Map<string, number>;
    parent: Map<string, GridPoint>;
} {
    const { start, budget, passable, standable, stepCost, stepBlocked } = input;

    const limit = budget + MOVE_EPS;

    const startKey = cellKey(start);

    const g = new Map([[startKey, 0]]);

    const parent = new Map<string, GridPoint>();

    const done = new Set<string>();

    const queue: { cost: number; cell: GridPoint }[] = [
        { cost: 0, cell: start },
    ];

    const clearLine = (a: GridPoint, b: GridPoint) => {
        const line = cellLine(a, b);

        for (let i = 1; i < line.length; i++) {
            const cell = line[i]!;

            if (
                !passable(cell) ||
                stepCost(cell) !== 1 ||
                stepBlocked(line[i - 1]!, cell)
            )
                return false;
        }

        return true;
    };

    const relax = (cell: GridPoint, from: GridPoint, cost: number) => {
        const key = cellKey(cell);

        if (cost > limit || cost >= (g.get(key) ?? Infinity) - MOVE_EPS) return;

        g.set(key, cost);
        parent.set(key, from);
        queue.push({ cost, cell });
    };

    while (queue.length) {
        let best = 0;

        for (let i = 1; i < queue.length; i++)
            if (queue[i]!.cost < queue[best]!.cost) best = i;

        const { cell: cur } = queue.splice(best, 1)[0]!;

        const curKey = cellKey(cur);

        if (done.has(curKey)) continue;

        done.add(curKey);

        const curCost = g.get(curKey) ?? 0;

        const grand = parent.get(curKey);

        for (const [dx, dy] of DIRS) {
            const next = { x: cur.x + dx, y: cur.y + dy };

            if (!passable(next) || stepBlocked(cur, next)) continue;

            const step = (dx !== 0 && dy !== 0 ? DIAG : 1) * stepCost(next);

            relax(next, cur, curCost + step);

            const viaStart = Math.hypot(next.x - start.x, next.y - start.y);

            if (viaStart <= limit && clearLine(start, next))
                relax(next, start, viaStart);

            if (grand) {
                const origin = g.get(cellKey(grand)) ?? 0;

                const direct =
                    origin + Math.hypot(next.x - grand.x, next.y - grand.y);

                if (direct <= limit && clearLine(grand, next))
                    relax(next, grand, direct);
            }
        }
    }

    const cost = new Map<string, number>();

    for (const [key, value] of g) {
        if (key === startKey) continue;

        const [x, y] = key.split(':').map(Number);

        if (standable({ x: x!, y: y! })) cost.set(key, round6(value));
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
