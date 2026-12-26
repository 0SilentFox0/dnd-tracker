import { makeDsu } from './dsu';
import { pick, randInt, type Rng, shuffled } from './rng';

import { cellKey, orthoNeighbors } from '@/lib/utils/battle/grid/geometry';
import { type GridSize, inShape, mazeCells } from '@/lib/utils/battle/modes/maze/grid';
import { allInteriorEdges, edgeCells, edgeKey } from '@/lib/utils/battle/modes/maze/walls';
import type { GridPoint, MazeDifficulty } from '@/types/battle/grid';

export const CARVE_ALGOS = [
    'backtracker',
    'prim',
    'kruskal',
    'hunt-and-kill',
    'growing-tree',
] as const;

export type CarveAlgo = (typeof CARVE_ALGOS)[number];

const ALGO_WEIGHTS: Record<MazeDifficulty, Record<CarveAlgo, number>> = {
    easy: {
        backtracker: 1,
        prim: 3,
        kruskal: 3,
        'hunt-and-kill': 1,
        'growing-tree': 2,
    },
    medium: {
        backtracker: 2,
        prim: 2,
        kruskal: 2,
        'hunt-and-kill': 2,
        'growing-tree': 2,
    },
    hard: {
        backtracker: 3,
        prim: 1,
        kruskal: 1,
        'hunt-and-kill': 3,
        'growing-tree': 2,
    },
};

export const LOOP_RANGE: Record<MazeDifficulty, [number, number]> = {
    easy: [0.15, 0.35],
    medium: [0.04, 0.14],
    hard: [0, 0.05],
};

export function pickAlgo(difficulty: MazeDifficulty, rnd: Rng): CarveAlgo {
    const weights = ALGO_WEIGHTS[difficulty];

    let roll = rnd() * CARVE_ALGOS.reduce((sum, a) => sum + weights[a], 0);

    for (const algo of CARVE_ALGOS) {
        roll -= weights[algo];

        if (roll < 0) return algo;
    }

    return CARVE_ALGOS[CARVE_ALGOS.length - 1];
}

function openEdge(walls: Set<string>, a: GridPoint, b: GridPoint): void {
    walls.delete(edgeKey(a, b) as string);
}

const shapeNeighbors = (grid: GridSize, p: GridPoint): GridPoint[] =>
    orthoNeighbors(grid, p).filter((n) => inShape(grid, n));

export function innerWallKeys(grid: GridSize, walls: Set<string>): string[] {
    return [...walls].filter((key) =>
        edgeCells(key).every((c) => inShape(grid, c))
    );
}

function randomStart(grid: GridSize, rnd: Rng): GridPoint {
    return pick(rnd, mazeCells(grid));
}

function carveBacktracker(grid: GridSize, walls: Set<string>, rnd: Rng): void {
    const start = randomStart(grid, rnd);

    const visited = new Set([cellKey(start)]);

    const stack = [start];

    while (stack.length) {
        const cur = stack[stack.length - 1];

        const next = shapeNeighbors(grid, cur).filter(
            (n) => !visited.has(cellKey(n))
        );

        if (!next.length) {
            stack.pop();
            continue;
        }

        const n = pick(rnd, next);

        openEdge(walls, cur, n);
        visited.add(cellKey(n));
        stack.push(n);
    }
}

function carvePrim(grid: GridSize, walls: Set<string>, rnd: Rng): void {
    const start = randomStart(grid, rnd);

    const visited = new Set([cellKey(start)]);

    const frontier: GridPoint[] = [];

    const inFrontier = new Set<string>();

    const expand = (p: GridPoint) => {
        for (const n of shapeNeighbors(grid, p)) {
            const key = cellKey(n);

            if (visited.has(key) || inFrontier.has(key)) continue;

            inFrontier.add(key);
            frontier.push(n);
        }
    };

    expand(start);

    while (frontier.length) {
        const i = randInt(rnd, frontier.length);

        const cell = frontier[i];

        frontier[i] = frontier[frontier.length - 1];
        frontier.pop();

        const links = shapeNeighbors(grid, cell).filter((n) =>
            visited.has(cellKey(n))
        );

        openEdge(walls, cell, pick(rnd, links));
        visited.add(cellKey(cell));
        expand(cell);
    }
}

function carveKruskal(grid: GridSize, walls: Set<string>, rnd: Rng): void {
    const dsu = makeDsu();

    for (const key of shuffled(rnd, innerWallKeys(grid, walls))) {
        const [a, b] = edgeCells(key);

        if (dsu.union(cellKey(a), cellKey(b))) walls.delete(key);
    }
}

function carveHuntAndKill(grid: GridSize, walls: Set<string>, rnd: Rng): void {
    const cells = mazeCells(grid);

    const visited = new Set<string>();

    let cur = randomStart(grid, rnd);

    visited.add(cellKey(cur));

    let scanFrom = 0;

    for (;;) {
        for (;;) {
            const next = shapeNeighbors(grid, cur).filter(
                (n) => !visited.has(cellKey(n))
            );

            if (!next.length) break;

            const n = pick(rnd, next);

            openEdge(walls, cur, n);
            visited.add(cellKey(n));
            cur = n;
        }

        while (scanFrom < cells.length && visited.has(cellKey(cells[scanFrom])))
            scanFrom++;

        let hunted: GridPoint | null = null;

        for (let i = scanFrom; i < cells.length && !hunted; i++) {
            const cell = cells[i];

            if (visited.has(cellKey(cell))) continue;

            const links = shapeNeighbors(grid, cell).filter((n) =>
                visited.has(cellKey(n))
            );

            if (!links.length) continue;

            openEdge(walls, cell, pick(rnd, links));
            hunted = cell;
        }

        if (!hunted) return;

        visited.add(cellKey(hunted));
        cur = hunted;
    }
}

function carveGrowingTree(grid: GridSize, walls: Set<string>, rnd: Rng): void {
    const newestShare = 0.15 + rnd() * 0.8;

    const start = randomStart(grid, rnd);

    const visited = new Set([cellKey(start)]);

    const active = [start];

    while (active.length) {
        const i =
            rnd() < newestShare ? active.length - 1 : randInt(rnd, active.length);

        const cur = active[i];

        const next = shapeNeighbors(grid, cur).filter(
            (n) => !visited.has(cellKey(n))
        );

        if (!next.length) {
            active.splice(i, 1);
            continue;
        }

        const n = pick(rnd, next);

        openEdge(walls, cur, n);
        visited.add(cellKey(n));
        active.push(n);
    }
}

const CARVERS: Record<
    CarveAlgo,
    (grid: GridSize, walls: Set<string>, rnd: Rng) => void
> = {
    backtracker: carveBacktracker,
    prim: carvePrim,
    kruskal: carveKruskal,
    'hunt-and-kill': carveHuntAndKill,
    'growing-tree': carveGrowingTree,
};

export function carvePerfect(
    grid: GridSize,
    algo: CarveAlgo,
    rnd: Rng
): Set<string> {
    const walls = new Set(allInteriorEdges(grid));

    CARVERS[algo](grid, walls, rnd);

    return walls;
}

export function addLoops(
    grid: GridSize,
    walls: Set<string>,
    difficulty: MazeDifficulty,
    rnd: Rng
): void {
    const removable = innerWallKeys(grid, walls);

    const [lo, hi] = LOOP_RANGE[difficulty];

    const count = Math.round(removable.length * (lo + rnd() * (hi - lo)));

    for (const key of shuffled(rnd, removable).slice(0, count))
        walls.delete(key);
}
