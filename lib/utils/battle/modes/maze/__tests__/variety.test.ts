import { describe, expect, it } from 'vitest';

import { mazeCells,type MazeGrid } from '../grid';
import {
    allInteriorEdges,
    edgeCells,
    inStartZone,
    isEdgeCell,
    isStartCell,
    mazeNeighbors,
    wallSet,
} from '../walls';

import { MAZE_SHAPES, ParticipantSide } from '@/lib/constants/battle';
import { MAZE_LIMITS } from '@/lib/constants/battle';
import { placed } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { cellKey, parseCellKey } from '@/lib/utils/battle/grid/geometry';
import { MAZE_EXIT_MIN_DISTANCE } from '@/lib/utils/battle/modes/maze/constants';
import { CARVE_ALGOS, pickAlgo } from '@/lib/utils/battle/modes/maze/generation/carve';
import { allReachExit, mazeDistances } from '@/lib/utils/battle/modes/maze/generation/connectivity';
import { generateMaze, reshuffleMaze } from '@/lib/utils/battle/modes/maze/generation/generate';
import { mulberry32 } from '@/lib/utils/battle/modes/maze/generation/rng';
import { carveRooms, planRooms, roomCells } from '@/lib/utils/battle/modes/maze/generation/rooms';
import { scatterStarts } from '@/lib/utils/battle/modes/maze/generation/scatter';
import { shapeCells } from '@/lib/utils/battle/modes/maze/generation/shape';
import { placeMazeParticipants } from '@/lib/utils/battle/modes/maze/movement/movement';
import { mazePlacementError } from '@/lib/utils/battle/modes/maze/movement/placement';
import { MAZE_TEXTS } from '@/lib/utils/battle/modes/maze/texts';
import type {
    GridPoint,
    MazeConfig,
    MazeDifficulty,
    MazeShape,
} from '@/types/battle/grid';

const LEVELS: MazeDifficulty[] = ['easy', 'medium', 'hard'];

const SIZES = [11, 17];

const SEEDS = Array.from({ length: 40 }, (_, i) => i);

function fresh(
    difficulty: MazeDifficulty,
    size: number,
    seed: number,
    shape: MazeShape = 'square'
): { maze: MazeConfig; grid: MazeGrid } {
    const inside = shapeCells(shape, size, size);

    const base = { cols: size, rows: size, ...(inside ? { inside } : {}) };

    const maze = generateMaze({
        grid: { cols: size, rows: size },
        shape,
        difficulty,
        teleportPairs: 1,
        fogPatches: 1,
        exit: null,
        positions: [],
        starts: [],
        seed,
    });

    if ('error' in maze) throw new Error(`${maze.error} (${difficulty} ${size} ${shape} ${seed})`);

    return { maze, grid: { ...base, maze } };
}

function stats({ maze, grid }: { maze: MazeConfig; grid: MazeGrid }) {
    const walls = wallSet(maze);

    const cells = mazeCells(grid);

    let open = 0;

    let deadEnds = 0;

    for (const c of cells) {
        const n = mazeNeighbors(grid, walls, c).length;

        open += n;

        if (n === 1) deadEnds++;
    }

    return {
        deadEndShare: deadEnds / cells.length,
        loops: open / 2 - (cells.length - 1),
    };
}

const jaccard = (a: Set<string>, b: Set<string>) => {
    let both = 0;

    for (const k of a) if (b.has(k)) both++;

    return both / (a.size + b.size - both);
};

const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;

describe('maze variety', () => {
    for (const difficulty of LEVELS) {
        for (const size of SIZES) {
            describe(`${difficulty} ${size}x${size}`, () => {
                const mazes = SEEDS.map((seed) => fresh(difficulty, size, seed));

                it('uses at least four distinct algorithms', () => {
                    const used = new Set(
                        SEEDS.map((seed) => pickAlgo(difficulty, mulberry32(seed)))
                    );

                    expect(used.size).toBeGreaterThanOrEqual(4);
                });

                it('mazes of different seeds are far from identical', () => {
                    const sets = mazes.map((m) => new Set(m.maze.walls));

                    const sims: number[] = [];

                    for (let i = 0; i < sets.length; i++)
                        for (let j = i + 1; j < sets.length; j++)
                            sims.push(jaccard(sets[i], sets[j]));

                    // measured 0.21-0.30 across difficulties and sizes
                    expect(mean(sims)).toBeLessThan(0.4);
                });

                it('dead-end share and loop count vary between seeds', () => {
                    const all = mazes.map(stats);

                    expect(new Set(all.map((s) => s.loops)).size).toBeGreaterThan(10);
                    expect(
                        new Set(all.map((s) => s.deadEndShare.toFixed(3))).size
                    ).toBeGreaterThan(10);
                });

                it('exit is interior in 25-75 % of fresh setups, both start kinds occur', () => {
                    const interior = mazes.filter(
                        (m) => !isEdgeCell(m.grid, m.maze.exit as GridPoint)
                    ).length;

                    expect(interior / mazes.length).toBeGreaterThanOrEqual(0.25);
                    expect(interior / mazes.length).toBeLessThanOrEqual(0.75);
                    expect(mazes.some((m) => m.maze.starts)).toBe(true);
                    expect(mazes.some((m) => !m.maze.starts)).toBe(true);
                });

                it('is deterministic, reachable, and keeps the exit out of the start zone', () => {
                    for (const [seed, { maze, grid }] of mazes.entries()) {
                        expect(fresh(difficulty, size, seed).maze).toEqual(maze);

                        const zone = (maze.starts ?? []).map(parseCellKey);

                        expect(allReachExit(grid, zone)).toBe(true);
                        expect(inStartZone(maze, maze.exit as GridPoint)).toBe(false);

                        if (!zone.length) continue;

                        expect(zone.length).toBeGreaterThanOrEqual(4);

                        const dist = mazeDistances(grid, zone);

                        expect(
                            dist.get(cellKey(maze.exit as GridPoint)) ?? -1
                        ).toBeGreaterThanOrEqual(
                            Math.min(
                                MAZE_EXIT_MIN_DISTANCE,
                                Math.max(...dist.values())
                            )
                        );

                        const walls = wallSet(maze);

                        for (const c of zone)
                            for (const n of zone)
                                if (Math.abs(c.x - n.x) + Math.abs(c.y - n.y) === 1)
                                    expect(
                                        mazeNeighbors(grid, walls, c).some(
                                            (m) => cellKey(m) === cellKey(n)
                                        )
                                    ).toBe(true);
                    }
                });
            });
        }
    }
});

describe('pickAlgo', () => {
    it('covers every algorithm and shifts weights by difficulty', () => {
        const count = (difficulty: MazeDifficulty) => {
            const out: Record<string, number> = {};

            const rnd = mulberry32(1);

            for (let i = 0; i < 4000; i++) {
                const a = pickAlgo(difficulty, rnd);

                out[a] = (out[a] ?? 0) + 1;
            }

            return out;
        };

        const easy = count('easy');

        const hard = count('hard');

        expect(Object.keys(easy).sort()).toEqual([...CARVE_ALGOS].sort());
        expect(easy.prim + easy.kruskal).toBeGreaterThan(
            hard.prim + hard.kruskal
        );
        expect(hard.backtracker + hard['hunt-and-kill']).toBeGreaterThan(
            easy.backtracker + easy['hunt-and-kill']
        );
    });
});

describe('rooms', () => {
    it('are disjoint rectangles inside the shape with open interiors and a connected maze', () => {
        for (const shape of MAZE_SHAPES) {
            for (const difficulty of LEVELS) {
                const size = 15;

                const inside = shapeCells(shape, size, size);

                const grid = { cols: size, rows: size, ...(inside ? { inside } : {}) };

                for (let seed = 0; seed < 10; seed++) {
                    const rnd = mulberry32(seed);

                    const walls = new Set(allInteriorEdges(grid));

                    const rooms = planRooms(grid, difficulty, rnd);

                    carveRooms(grid, walls, rooms, rnd);

                    const keys = rooms.map((r) => roomCells(r).map(cellKey));

                    expect(new Set(keys.flat()).size).toBe(keys.flat().length);

                    for (const r of rooms) {
                        expect(r.w).toBeGreaterThanOrEqual(2);
                        expect(r.h).toBeGreaterThanOrEqual(2);
                        expect(r.w * r.h).toBeLessThanOrEqual(12);

                        for (const c of roomCells(r)) {
                            expect(!inside || inside.has(cellKey(c))).toBe(true);

                            for (const n of roomCells(r))
                                if (Math.abs(c.x - n.x) + Math.abs(c.y - n.y) === 1) {
                                    const maze = { walls: [...walls] } as MazeConfig;

                                    expect(
                                        mazeNeighbors(grid, wallSet(maze), c).some((m) => cellKey(m) === cellKey(n))
                                    ).toBe(true);
                                }
                        }
                    }

                    const maze = { walls: [...walls] } as MazeConfig;

                    const cells = mazeCells(grid);

                    const dist = mazeDistances({ ...grid, maze }, [cells[0]]);

                    expect(cells.every((c) => dist.has(cellKey(c)))).toBe(true);
                }
            }
        }
    });
});

describe('shapes', () => {
    for (const shape of MAZE_SHAPES) {
        for (const size of [MAZE_LIMITS.minSide, MAZE_LIMITS.maxSide]) {
            it(`${shape} ${size}: generates and stays connected`, () => {
                for (const difficulty of LEVELS) {
                    for (let seed = 0; seed < 6; seed++) {
                        const { maze, grid } = fresh(difficulty, size, seed, shape);

                        const cells = mazeCells(grid);

                        expect(cells.length).toBeGreaterThan(size);

                        const dist = mazeDistances(grid, [maze.exit as GridPoint]);

                        expect(cells.every((c) => dist.has(cellKey(c)))).toBe(true);
                        expect(
                            [...(maze.starts ?? [])].every((k) =>
                                grid.inside ? grid.inside.has(k) : true
                            )
                        ).toBe(true);
                    }
                }
            });
        }
    }
});

describe('start zone', () => {
    const base = fresh('medium', 12, 1).grid;

    const withStarts = (starts?: string[]): MazeGrid => ({
        ...base,
        maze: { ...base.maze, ...(starts ? { starts } : { starts: undefined }) },
    });

    it('isStartCell: the set when present, the edge otherwise', () => {
        const zone = withStarts(['5:5', '6:5']);

        expect(isStartCell(zone, { x: 5, y: 5 })).toBe(true);
        expect(isStartCell(zone, { x: 0, y: 3 })).toBe(false);

        const edge = withStarts();

        expect(isStartCell(edge, { x: 0, y: 3 })).toBe(true);
        expect(isStartCell(edge, { x: 5, y: 5 })).toBe(false);
    });

    it('heroes may be placed only in the start zone before the first step', () => {
        const hero = placed('h', { side: ParticipantSide.ALLY });

        const ask = (grid: MazeGrid, to: GridPoint) =>
            mazePlacementError(
                { ...grid, maze: { ...grid.maze, exit: { x: 11, y: 11 } } },
                { participants: [hero], mover: hero, to }
            );

        const zone = withStarts(['5:5']);

        expect(ask(zone, { x: 5, y: 5 })).toBeNull();
        expect(ask(zone, { x: 0, y: 3 })).toBe(MAZE_TEXTS.placement.edge);
        expect(ask(withStarts(), { x: 0, y: 3 })).toBeNull();
        expect(ask(withStarts(), { x: 5, y: 5 })).toBe(MAZE_TEXTS.placement.edge);
    });

    it('scatterStarts keeps heroes inside the zone', () => {
        const zone = withStarts(['5:5', '6:5', '5:6', '6:6']);

        const open = { ...zone, maze: { ...zone.maze, exit: null, teleports: [] } };

        const out = scatterStarts(open, ['a', 'b', 'c'], mulberry32(3)) ?? {};

        for (const c of Object.values(out)) expect(isStartCell(zone, c)).toBe(true);

        const five = Object.values(
            scatterStarts(open, ['a', 'b', 'c', 'd', 'e'], mulberry32(3)) ?? {}
        );

        expect(new Set(five.map(cellKey)).size).toBe(5);
        expect(five.filter((c) => isStartCell(zone, c))).toHaveLength(4);
    });

    it('a full zone lets the next hero stand outside it', () => {
        const zone = withStarts(['5:5', '6:5']);

        const a = placed('a', { side: ParticipantSide.ALLY, at: { x: 5, y: 5 } });

        const b = placed('b', { side: ParticipantSide.ALLY, at: { x: 6, y: 5 } });

        const c = placed('c', { side: ParticipantSide.ALLY });

        const ask = (participants: typeof a[]) =>
            mazePlacementError(zone, { participants, mover: c, to: { x: 0, y: 3 } });

        expect(ask([a, c])).toBe(MAZE_TEXTS.placement.edge);
        expect(ask([a, b, c])).toBeNull();
    });

    it('placeMazeParticipants seats a party larger than the zone next to it', () => {
        const zone = withStarts(['5:5', '6:5']);

        const heroes = ['a', 'b', 'c', 'd'].map((id) =>
            placed(id, { side: ParticipantSide.ALLY })
        );

        const out = placeMazeParticipants(
            { ...zone, maze: { ...zone.maze, teleports: [], fog: [], exit: null } },
            heroes
        );

        const cells = out.flatMap((p) => p.battleData.position ?? []);

        expect(new Set(cells.map(cellKey)).size).toBe(4);
        expect(cells.filter((c) => isStartCell(zone, c))).toHaveLength(2);
    });

    it('fresh zones seat a large party: a room grown up to 16 cells or a quarter of the maze', () => {
        for (const shape of MAZE_SHAPES) {
            for (const seed of SEEDS) {
                const { maze, grid } = fresh('hard', 12, seed, shape);

                if (!maze.starts) continue;

                const cap = Math.min(16, Math.floor(mazeCells(grid).length / 4));

                expect(maze.starts.length).toBeGreaterThanOrEqual(cap);
            }
        }
    });

    it('reshuffle keeps the zone open, connected and free of features', () => {
        for (const seed of SEEDS.slice(0, 10)) {
            const { maze, grid } = fresh('hard', 14, seed);

            if (!maze.starts) continue;

            const out = reshuffleMaze({
                grid,
                maze,
                mode: 'walls',
                participantIds: [],
                positions: {},
                teleportPairs: 4,
                fogPatches: 4,
                seed: seed + 100,
            });

            if ('error' in out) throw new Error(out.error);

            const zone = new Set(maze.starts);

            expect(out.maze.starts).toEqual(maze.starts);
            expect(
                out.maze.walls.filter((k) =>
                    edgeCells(k).every((c) => zone.has(cellKey(c)))
                )
            ).toEqual([]);
            expect(out.maze.teleports.flat().some((p) => zone.has(cellKey(p)))).toBe(false);
            expect(out.maze.fog.some((k) => zone.has(k))).toBe(false);
            expect(
                allReachExit({ ...grid, maze: out.maze }, maze.starts.map(parseCellKey))
            ).toBe(true);
        }
    });
});
