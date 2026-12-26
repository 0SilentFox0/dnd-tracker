import { canFly } from './movement-modes';
import type { PathLimits, PathRules } from './path-cells';
import { searchHex } from './path-hex';
import { expandSegments, MOVE_EPS, searchSquare } from './path-square';

import {
    cellDistance,
    cellKey,
    cellLine,
    difficultSet,
    footprint,
    gridOf,
    samePoint,
} from '@/lib/utils/battle/grid/geometry';
import { hexCenter } from '@/lib/utils/battle/grid/hex';
import {
    ignoresDifficultTerrain,
    moveEdges,
    passesWalls,
} from '@/lib/utils/battle/grid/obstacles/edges';
import {
    fits,
    footprintSizeOf,
    occupiedBy,
} from '@/lib/utils/battle/grid/occupancy';
import { barrierStepper } from '@/lib/utils/battle/spell/zones/barrier';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridKind, GridPoint } from '@/types/battle/grid';

export interface PathSearch {
    cost: Map<string, number>;
    parent: Map<string, GridPoint>;
    preds?: Map<string, GridPoint[]>;
    anyAngle?: boolean;
}

export function reachable(
    map: BattleMapConfig,
    participants: BattleParticipant[],
    mover: BattleParticipant,
    budget: number,
    opts: { avoid?: ReadonlySet<string>; rules: Ruleset }
): Map<string, number> {
    return searchPaths(map, participants, mover, budget, opts).cost;
}

interface Route {
    through: number;
    deviation: number;
    prev: GridPoint | null;
}

// Hex steps are all the same length, so among the equal-cost routes (the `preds` DAG) pick the one
// that passes through the fewest occupied cells, then stays closest to the straight segment.
function straightestHexPath(
    { cost, preds }: Required<Omit<PathSearch, 'anyAngle'>>,
    start: GridPoint,
    to: GridPoint
): GridPoint[] {
    const a = hexCenter(start);

    const b = hexCenter(to);

    const dx = b.x - a.x;

    const dy = b.y - a.y;

    const span = Math.hypot(dx, dy) || 1;

    const offLine = (c: GridPoint) => {
        const p = hexCenter(c);

        return Math.abs(dx * (a.y - p.y) - (a.x - p.x) * dy) / span;
    };

    const startKey = cellKey(start);

    const memo = new Map<string, Route>([
        [startKey, { through: 0, deviation: 0, prev: null }],
    ]);

    const best = (cell: GridPoint): Route => {
        const key = cellKey(cell);

        const known = memo.get(key);

        if (known) return known;

        const own = cost.has(key) ? 0 : 1;

        const d = offLine(cell);

        let route: Route | null = null;

        for (const p of preds.get(key) ?? []) {
            const sub = best(p);

            const through = sub.through + own;

            const deviation = Math.max(sub.deviation, d);

            if (
                !route ||
                through < route.through ||
                (through === route.through &&
                    deviation < route.deviation - 1e-6)
            )
                route = { through, deviation, prev: p };
        }

        const result = route ?? { through: 0, deviation: d, prev: null };

        memo.set(key, result);

        return result;
    };

    best(to);

    const path: GridPoint[] = [];

    for (
        let cur: GridPoint | null = to;
        cur && cellKey(cur) !== startKey;
        cur = memo.get(cellKey(cur))?.prev ?? null
    )
        path.unshift(cur);

    return path;
}

export function pathFrom(
    search: PathSearch,
    mover: BattleParticipant,
    to: GridPoint
): GridPoint[] | null {
    const { cost, parent, preds } = search;

    const start = mover.battleData.position;

    if (!start || !cost.has(cellKey(to))) return null;

    if (preds) return straightestHexPath({ cost, parent, preds }, start, to);

    const chain: GridPoint[] = [];

    for (
        let cur: GridPoint | undefined = to;
        cur && cellKey(cur) !== cellKey(start);
        cur = parent.get(cellKey(cur))
    )
        chain.unshift(cur);

    return search.anyAngle ? expandSegments(chain, start) : chain;
}

/** The way of one move: the straight line when nothing is in it, else a search that ends at `to`. */
export function pathTo(
    map: BattleMapConfig,
    participants: BattleParticipant[],
    mover: BattleParticipant,
    to: GridPoint,
    budget: number,
    maxCells?: number
): GridPoint[] | null {
    const rules = pathRules(map, participants, mover);

    if (!rules || !rules.standable(to) || samePoint(rules.start, to))
        return null;

    const grid = gridOf(map);

    return (
        straightPath(rules, to, grid, budget) ??
        pathFrom(
            searchWith(rules, grid, { budget, maxCells, target: to }),
            mover,
            to
        )
    );
}

function straightPath(
    rules: PathRules,
    to: GridPoint,
    grid: GridKind,
    budget: number
): GridPoint[] | null {
    const { start, passable, standable, stepCost, stepBlocked } = rules;

    const cost =
        grid === 'hex'
            ? cellDistance(start, to, grid)
            : Math.hypot(to.x - start.x, to.y - start.y);

    if (cost > budget + MOVE_EPS) return null;

    const line = cellLine(start, to, grid);

    const clear = line.every(
        (cell, i) =>
            i === 0 ||
            (passable(cell) &&
                stepCost(cell) === 1 &&
                (grid === 'square' || standable(cell)) &&
                !stepBlocked?.(line[i - 1], cell))
    );

    return clear ? line.slice(1) : null;
}

function pathRules(
    map: BattleMapConfig,
    participants: BattleParticipant[],
    mover: BattleParticipant,
    opts: { avoid?: ReadonlySet<string>; rules?: Ruleset } = {}
): PathRules | null {
    const start = mover.battleData.position;

    if (!start) return null;

    const grid = gridOf(map);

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

    const touches = (anchor: GridPoint, set: ReadonlySet<string>) =>
        set.size > 0 &&
        footprint(anchor, size, grid).some((c) => set.has(cellKey(c)));

    const edges = passesWalls(mover) ? null : moveEdges(map);

    const barrier = map.spellZones
        ? barrierStepper(map, participants, mover, opts.rules)
        : null;

    const stepBlocked = (cur: GridPoint, next: GridPoint) => {
        if (barrier?.(cur, next)) return true;

        if (!edges) return false;

        for (let dy = 0; dy < size; dy++)
            for (let dx = 0; dx < size; dx++)
                if (edges(cur.x + dx, cur.y + dy, next.x + dx, next.y + dy))
                    return true;

        return false;
    };

    const difficult =
        ignoresDifficultTerrain(mover, map.biome) || canFly(mover)
            ? new Set<string>()
            : difficultSet(map);

    return {
        cols: map.cols,
        rows: map.rows,
        start,
        passable: (a) =>
            fits(map, a, size, walls) && !(avoid && touches(a, avoid)),
        standable: (a) => fits(map, a, size, taken),
        stepCost: (a) => (touches(a, difficult) ? 2 : 1),
        stepBlocked: edges || barrier ? stepBlocked : null,
    };
}

const searchWith = (
    rules: PathRules,
    grid: GridKind,
    limits: PathLimits
): PathSearch =>
    grid === 'hex'
        ? searchHex(rules, limits)
        : { ...searchSquare(rules, limits), anyAngle: true };

export function searchPaths(
    map: BattleMapConfig,
    participants: BattleParticipant[],
    mover: BattleParticipant,
    budget: number,
    opts: { avoid?: ReadonlySet<string>; rules: Ruleset }
): PathSearch {
    const rules = pathRules(map, participants, mover, opts);

    return rules
        ? searchWith(rules, gridOf(map), { budget })
        : { cost: new Map(), parent: new Map() };
}
