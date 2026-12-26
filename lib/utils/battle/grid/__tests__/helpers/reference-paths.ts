import {
    cellKey,
    difficultSet,
    footprint,
    gridOf,
    neighbors,
} from '../../geometry';
import { cellCenter } from '../../layout';
import { fits, footprintSizeOf, occupiedBy } from '../../occupancy';

import { canFly } from '@/lib/utils/battle/grid/movement/movement-modes';
import type { PathSearch } from '@/lib/utils/battle/grid/movement/path';
import { MOVE_EPS } from '@/lib/utils/battle/grid/movement/path-square';
import {
    edgeBlocks,
    ignoresDifficultTerrain,
    passesWalls,
    wallsOf,
} from '@/lib/utils/battle/grid/obstacles/edges';
import { barrierStepper } from '@/lib/utils/battle/spell/zones/barrier';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';

/** The search as it was before the queue and the typed arrays: the oracle of `path-parity.test.ts`. */

function cellLine(a: GridPoint, b: GridPoint): GridPoint[] {
    const dx = Math.abs(b.x - a.x);

    const dy = -Math.abs(b.y - a.y);

    const sx = a.x < b.x ? 1 : -1;

    const sy = a.y < b.y ? 1 : -1;

    const out: GridPoint[] = [];

    let { x, y } = a;

    let err = dx + dy;

    for (;;) {
        out.push({ x, y });

        if (x === b.x && y === b.y) return out;

        const e2 = 2 * err;

        if (e2 >= dy) {
            err += dy;
            x += sx;
        }

        if (e2 <= dx) {
            err += dx;
            y += sy;
        }
    }
}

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

interface SquareSearchInput {
    start: GridPoint;
    budget: number;
    passable: (anchor: GridPoint) => boolean;
    standable: (anchor: GridPoint) => boolean;
    stepCost: (anchor: GridPoint) => number;
    stepBlocked: (from: GridPoint, to: GridPoint) => boolean;
}

function searchSquare(input: SquareSearchInput): {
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
            const cell = line[i];

            if (
                !passable(cell) ||
                stepCost(cell) !== 1 ||
                stepBlocked(line[i - 1], cell)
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
            if (queue[i].cost < queue[best].cost) best = i;

        const { cell: cur } = queue.splice(best, 1)[0];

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

export function referencePaths(
    map: BattleMapConfig,
    participants: BattleParticipant[],
    mover: BattleParticipant,
    budget: number,
    opts: { avoid?: ReadonlySet<string>; rules?: Ruleset } = {}
): PathSearch {
    const start = mover.battleData.position;

    const result = new Map<string, number>();

    const parent = new Map<string, GridPoint>();

    if (!start) return { cost: result, parent };

    const grid = gridOf(map);

    const preds = grid === 'hex' ? new Map<string, GridPoint[]>() : undefined;

    const size = footprintSizeOf(mover, grid);

    const notMe = (p: BattleParticipant) =>
        p.basicInfo.id !== mover.basicInfo.id;

    const walls = occupiedBy(
        participants,
        (p) => notMe(p) && p.basicInfo.side !== mover.basicInfo.side,
        grid
    );

    const taken = occupiedBy(participants, notMe, grid);

    const { avoid } = opts;

    const touchesAvoid = (anchor: GridPoint) =>
        !!avoid?.size &&
        footprint(anchor, size, grid).some((c) => avoid.has(cellKey(c)));

    const hasEdges =
        (wallsOf(map).size > 0 || !!map.bars?.length) && !passesWalls(mover);

    const barrier = map.spellZones
        ? barrierStepper(map, participants, mover, opts.rules)
        : null;

    const stepBlocked = (cur: GridPoint, next: GridPoint) => {
        if (barrier?.(cur, next)) return true;

        if (!hasEdges) return false;

        const to = footprint(next, size, grid);

        return footprint(cur, size, grid).some((c, i) =>
            edgeBlocks(map, c, to[i], 'move')
        );
    };

    const difficult = ignoresDifficultTerrain(mover, map.biome) || canFly(mover)
        ? new Set<string>()
        : difficultSet(map);

    const stepCost = (anchor: GridPoint) =>
        difficult.size > 0 &&
        footprint(anchor, size, grid).some((c) => difficult.has(cellKey(c)))
            ? 2
            : 1;

    if (grid === 'square') {
        const found = searchSquare({
            start,
            budget,
            passable: (a) => fits(map, a, size, walls) && !touchesAvoid(a),
            standable: (a) => fits(map, a, size, taken),
            stepCost,
            stepBlocked,
        });

        return { ...found, anyAngle: true };
    }

    const seen = new Map([[cellKey(start), 0]]);

    const length = new Map([[cellKey(start), 0]]);

    const through = new Map([[cellKey(start), 0]]);

    const buckets: GridPoint[][] = [[start]];

    for (let cost = 0; cost < buckets.length && cost < budget; cost++) {
        for (const cur of buckets[cost] ?? []) {
            const curKey = cellKey(cur);

            if (seen.get(curKey) !== cost) continue;

            const from = cellCenter(cur, grid);

            for (const next of neighbors(cur, grid)) {
                const key = cellKey(next);

                const nextCost = cost + stepCost(next);

                const known = seen.get(key);

                if (nextCost > budget || (known ?? Infinity) < nextCost)
                    continue;

                const to = cellCenter(next, grid);

                const nextLength =
                    (length.get(curKey) ?? 0) +
                    Math.hypot(to.x - from.x, to.y - from.y);

                const nextThrough =
                    (through.get(curKey) ?? 0) +
                    (fits(map, next, size, taken) ? 0 : 1);

                const knownThrough = through.get(key) ?? Infinity;

                if (
                    stepBlocked(cur, next) ||
                    !fits(map, next, size, walls) ||
                    touchesAvoid(next)
                )
                    continue;

                if (known === nextCost) preds?.get(key)?.push(cur);

                if (
                    known === nextCost &&
                    (nextThrough > knownThrough ||
                        (nextThrough === knownThrough &&
                            nextLength >= (length.get(key) ?? Infinity) - 1e-6))
                )
                    continue;

                seen.set(key, nextCost);
                length.set(key, nextLength);
                through.set(key, nextThrough);
                parent.set(key, cur);

                if (known !== nextCost) preds?.set(key, [cur]);

                if (known === undefined) (buckets[nextCost] ??= []).push(next);

                if (fits(map, next, size, taken)) result.set(key, nextCost);
                else result.delete(key);
            }
        }
    }

    return { cost: result, parent, preds };
}
