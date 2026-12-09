import { cellFeetOf } from './cell-feet';
import {
    edgeBlocks,
    ignoresDifficultTerrain,
    passesWalls,
    wallsOf,
} from './edges';
import {
    cellKey,
    difficultSet,
    footprint,
    footprintDistance,
    gridOf,
    neighbors,
} from './geometry';
import { hexCenter } from './hex';
import { cellCenter } from './layout';
import { canFly, flySpeed } from './movement-modes';
import {
    cellsOf,
    fits,
    footprintSizeOf,
    isOnMap,
    occupiedBy,
} from './occupancy';
import { expandSegments, searchSquare } from './path-square';

import { EffectMarker } from '@/lib/constants/battle';
import { statWithModifiers } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { isActive } from '@/lib/utils/abilities/engine/core/participants';
import { seesFrightSource } from '@/lib/utils/battle/conditions/frightened';
import { conditionSourceIds } from '@/lib/utils/battle/conditions/query';
import { hasEffectMarker } from '@/lib/utils/battle/participant/state';
import { barrierStepper } from '@/lib/utils/battle/spell/zone-barrier';
import { sightEnvOf } from '@/lib/utils/battle/vision/sight';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle-grid';

export function baseMovement(p: BattleParticipant, rules: Ruleset): number {
    if (hasEffectMarker(p, EffectMarker.IMMOBILIZED)) return 0;

    const speed = statWithModifiers(
        [p],
        p.basicInfo.id,
        'speed',
        Math.max(p.combatStats.speed, flySpeed(p))
    );

    return Math.max(0, Math.floor(speed / cellFeetOf(rules)));
}

export function movementBudget(p: BattleParticipant, rules: Ruleset): number {
    return baseMovement(p, rules) + (p.battleData.extraMovement ?? 0);
}

export function remainingMovement(
    p: BattleParticipant,
    rules: Ruleset
): number {
    return Math.max(
        0,
        movementBudget(p, rules) - (p.battleData.movementUsed ?? 0)
    );
}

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
    opts: { avoid?: ReadonlySet<string> } = {}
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

export const pathTo = (
    map: BattleMapConfig,
    participants: BattleParticipant[],
    mover: BattleParticipant,
    to: GridPoint,
    budget: number
) => pathFrom(searchPaths(map, participants, mover, budget), mover, to);

export function searchPaths(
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

    // Among equal-cost routes prefer fewer occupied cells passed through, then the straightest.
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

export function moveBudget(
    {
        rules,
    }: { map: BattleMapConfig; dmUserId: string | null; rules: Ruleset },
    p: BattleParticipant
): number {
    return remainingMovement(p, rules);
}

export type MoveBlock = 'frightened' | 'forcedApproach' | 'forcedFlee';

export function directionalMoveBlock(
    map: BattleMapConfig | null | undefined,
    participants: BattleParticipant[],
    mover: BattleParticipant,
    to: GridPoint,
    cellFeet?: number
): MoveBlock | null {
    if (!map) return null;

    const grid = gridOf(map);

    const destination = footprint(to, footprintSizeOf(mover, grid), grid);

    const sources = conditionSourceIds(mover, 'frightened', participants);

    const sight = sources.length
        ? sightEnvOf(map, participants, cellFeet)
        : undefined;

    if (
        sight &&
        participants.some(
            (p) =>
                sources.includes(p.basicInfo.id) &&
                isActive(p) &&
                isOnMap(p) &&
                seesFrightSource(map, mover, p, participants, sight) &&
                footprintDistance(destination, cellsOf(p, grid), grid) <
                    footprintDistance(
                        cellsOf(mover, grid),
                        cellsOf(p, grid),
                        grid
                    )
        )
    )
        return 'frightened';

    const forced = mover.battleData.forcedAction;

    if (
        !forced?.sourceId ||
        (forced.action !== 'approach' && forced.action !== 'flee')
    )
        return null;

    const source = participants.find((p) => p.basicInfo.id === forced.sourceId);

    if (!source || !isActive(source) || !isOnMap(source)) return null;

    const sourceCells = cellsOf(source, grid);

    const after = footprintDistance(destination, sourceCells, grid);

    const before = footprintDistance(cellsOf(mover, grid), sourceCells, grid);

    if (forced.action === 'approach' && after > before) return 'forcedApproach';

    if (forced.action === 'flee' && after < before) return 'forcedFlee';

    return null;
}

export const frightenedBlocksMove = (
    map: BattleMapConfig | null | undefined,
    participants: BattleParticipant[],
    mover: BattleParticipant,
    to: GridPoint,
    cellFeet?: number
): boolean =>
    directionalMoveBlock(map, participants, mover, to, cellFeet) === 'frightened';
