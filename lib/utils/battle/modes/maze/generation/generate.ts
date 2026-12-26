import { addLoops, type CarveAlgo, carvePerfect, pickAlgo } from './carve';
import { allReachExit, mazeDistances } from './connectivity';
import { mulberry32, pick, type Rng } from './rng';
import { carveRooms, type MazeRoom, planRooms, roomCells } from './rooms';
import { scatterAll } from './scatter';
import { shapeCells } from './shape';

import { cellKey, inBounds, parseCellKey } from '@/lib/utils/battle/grid/geometry';
import {
    emptyMaze,
    MAZE_EXIT_MIN_DISTANCE,
    MAZE_INTERIOR_EXIT_SHARE,
    MAZE_INTERIOR_START_SHARE,
    MAZE_MAX_GENERATION_ATTEMPTS,
    MAZE_START_ROOM_COMFORT_CELLS,
    MAZE_START_ZONE_CELLS,
} from '@/lib/utils/battle/modes/maze/constants';
import { placeFog, placeTeleports } from '@/lib/utils/battle/modes/maze/features';
import { type GridSize, inShape, mazeCells,type MazeGrid } from '@/lib/utils/battle/modes/maze/grid';
import { MAZE_TEXTS } from '@/lib/utils/battle/modes/maze/texts';
import { edgeCells, isEdgeCell } from '@/lib/utils/battle/modes/maze/walls';
import type {
    GridPoint,
    MazeConfig,
    MazeDifficulty,
    MazeShape,
} from '@/types/battle/grid';

export interface GenerateInput {
    grid: GridSize;
    shape?: MazeShape;
    difficulty: MazeDifficulty;
    teleportPairs: number;
    fogPatches: number;
    exit: GridPoint | null;
    positions: GridPoint[];
    starts: GridPoint[];
    seed: number;
}

export interface ReshuffleInput {
    grid: GridSize;
    maze: MazeConfig;
    mode: 'walls' | 'scatter';
    participantIds: string[];
    positions: Record<string, GridPoint>;
    teleportPairs: number;
    fogPatches: number;
    seed: number;
}

export type ReshuffleResult = {
    maze: MazeConfig;
    positions: Record<string, GridPoint>;
};

function carveWalls(
    grid: GridSize,
    difficulty: MazeDifficulty,
    rnd: Rng
): { walls: string[]; algo: CarveAlgo; rooms: MazeRoom[] } {
    const algo = pickAlgo(difficulty, rnd);

    const walls = carvePerfect(grid, algo, rnd);

    addLoops(grid, walls, difficulty, rnd);

    const rooms = planRooms(grid, difficulty, rnd);

    carveRooms(grid, walls, rooms, rnd);

    return { walls: [...walls].sort(), algo, rooms };
}

function pickStartRoom(rooms: MazeRoom[], rnd: Rng): MazeRoom | null {
    const want = rnd() < MAZE_INTERIOR_START_SHARE;

    if (!want || !rooms.length) return null;

    const roomy = rooms.filter(
        (r) => r.w * r.h >= MAZE_START_ROOM_COMFORT_CELLS
    );

    return pick(rnd, roomy.length ? roomy : rooms);
}

/** The room grown along open passages so a whole party fits before the first step. */
function startZone(grid: MazeGrid, room: MazeRoom): string[] {
    const cells = roomCells(room);

    const fit = Math.min(
        MAZE_START_ZONE_CELLS,
        Math.floor(mazeCells(grid).length / 4)
    );

    const capacity = Math.max(cells.length, fit);

    return [...mazeDistances(grid, cells).keys()].slice(0, capacity);
}

function openZone(walls: Set<string>, zone: readonly string[]): void {
    const keys = new Set(zone);

    for (const key of [...walls])
        if (edgeCells(key).every((c) => keys.has(cellKey(c)))) walls.delete(key);
}

interface ExitArgs {
    grid: MazeGrid;
    input: GenerateInput;
    zone: ReadonlySet<string>;
    otherRooms: MazeRoom[];
}

function pickExit(
    { grid, input, zone, otherRooms }: ExitArgs,
    rnd: Rng
): GridPoint | null {
    const occupied = new Set(
        [...input.positions, ...input.starts].map(cellKey)
    );

    const free = mazeCells(grid).filter(
        (p) => !occupied.has(cellKey(p)) && !zone.has(cellKey(p))
    );

    if (!free.length) return null;

    const zoneCells = [...zone].map(parseCellKey);

    const sources =
        zoneCells.length > 0
            ? zoneCells
            : input.starts.length
              ? input.starts
              : input.positions;

    const dist = sources.length ? mazeDistances(grid, sources) : null;

    const distOf = (p: GridPoint) => dist?.get(cellKey(p)) ?? -1;

    const far = (cells: GridPoint[]) =>
        dist ? cells.filter((p) => distOf(p) >= MAZE_EXIT_MIN_DISTANCE) : cells;

    const interior = rnd() < MAZE_INTERIOR_EXIT_SHARE;

    let kind = free.filter((p) => interior !== isEdgeCell(grid, p));

    if (
        interior &&
        input.difficulty !== 'hard' &&
        otherRooms.length &&
        rnd() < 0.6
    ) {
        const inRooms = new Set(
            otherRooms.flatMap((r) => roomCells(r).map(cellKey))
        );

        const roomy = kind.filter((p) => inRooms.has(cellKey(p)));

        if (roomy.length) kind = roomy;
    }

    let pool = far(kind);

    if (!pool.length) pool = far(free);

    if (!pool.length) pool = free;

    if (input.difficulty === 'hard' && dist) {
        const best = Math.max(...pool.map(distOf));

        pool = pool.filter((p) => distOf(p) === best);
    }

    return pick(rnd, pool);
}

type Attempt<T> = T | { error: string } | null;

function retrySeeded<T>(
    seed: number,
    attempt: (rnd: Rng) => Attempt<T>
): T | { error: string } {
    for (let i = 0; i < MAZE_MAX_GENERATION_ATTEMPTS; i++) {
        const out = attempt(mulberry32(seed + i));

        if (out !== null) return out;
    }

    return { error: MAZE_TEXTS.generationFailed };
}

function withFeatures(
    grid: GridSize,
    maze: MazeConfig,
    counts: { teleportPairs: number; fogPatches: number },
    occupied: GridPoint[],
    rnd: Rng
): MazeConfig {
    const teleports = placeTeleports(
        grid,
        counts.teleportPairs,
        new Set(occupied.map(cellKey)),
        maze.exit,
        rnd
    );

    const exclude = new Set(teleports.flat().map(cellKey));

    if (maze.exit) exclude.add(cellKey(maze.exit));

    for (const key of maze.starts ?? []) exclude.add(key);

    return {
        ...maze,
        teleports,
        fog: placeFog(grid, counts.fogPatches, exclude, rnd),
    };
}

export function generateMaze(
    input: GenerateInput
): MazeConfig | { error: string } {
    const { difficulty, shape } = input;

    const grid: GridSize = {
        ...input.grid,
        inside: shapeCells(shape, input.grid.cols, input.grid.rows),
    };

    if (
        input.exit &&
        (!inBounds(grid, input.exit) || !inShape(grid, input.exit))
    )
        return { error: MAZE_TEXTS.cellOutside };

    const fresh =
        !input.exit && !input.positions.length && !input.starts.length;

    return retrySeeded(input.seed, (rnd) => {
        const carved = carveWalls(grid, difficulty, rnd);

        const startRoom = fresh ? pickStartRoom(carved.rooms, rnd) : null;

        const zone = startRoom
            ? startZone(
                  { ...grid, maze: { ...emptyMaze(difficulty), walls: carved.walls } },
                  startRoom
              )
            : [];

        const walls = new Set(carved.walls);

        openZone(walls, zone);

        const base: MazeConfig = {
            ...emptyMaze(difficulty),
            ...(shape && shape !== 'square' ? { shape } : {}),
            walls: [...walls].sort(),
            ...(zone.length ? { starts: zone } : {}),
        };

        const exit =
            input.exit ??
            pickExit(
                {
                    grid: { ...grid, maze: base },
                    input,
                    zone: new Set(zone),
                    otherRooms: carved.rooms.filter((r) => r !== startRoom),
                },
                rnd
            );

        if (!exit) return null;

        const points = [
            ...input.positions,
            ...input.starts,
            ...zone.map(parseCellKey),
        ];

        const maze = withFeatures(grid, { ...base, exit }, input, points, rnd);

        return allReachExit({ ...grid, maze }, points) ? maze : null;
    });
}

export function reshuffleMaze(
    input: ReshuffleInput
): ReshuffleResult | { error: string } {
    const { grid, maze: prev } = input;

    const zone = prev.starts ?? [];

    return retrySeeded(input.seed, (rnd): Attempt<ReshuffleResult> => {
        const walls = new Set(carveWalls(grid, prev.difficulty, rnd).walls);

        openZone(walls, zone);

        const base: MazeConfig = {
            ...prev,
            walls: [...walls].sort(),
            teleports: [],
            fog: [],
            marks: {},
        };

        const positions =
            input.mode === 'scatter'
                ? scatterAll({ ...grid, maze: base }, input.participantIds, rnd)
                : input.positions;

        if (!positions) return { error: MAZE_TEXTS.scatterNoRoom };

        const points = Object.values(positions);

        const maze = withFeatures(
            grid,
            base,
            input,
            [...points, ...zone.map(parseCellKey)],
            rnd
        );

        return allReachExit({ ...grid, maze }, points)
            ? { maze, positions }
            : null;
    });
}
