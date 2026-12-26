import { innerWallKeys } from './carve';
import { makeDsu } from './dsu';
import { randInt, type Rng, shuffled } from './rng';

import { cellKey, orthoNeighbors } from '@/lib/utils/battle/grid/geometry';
import { type GridSize, inShape, mazeCells } from '@/lib/utils/battle/modes/maze/grid';
import { edgeCells, edgeKey } from '@/lib/utils/battle/modes/maze/walls';
import type { GridPoint, MazeDifficulty } from '@/types/battle/grid';

export interface MazeRoom {
    x: number;
    y: number;
    w: number;
    h: number;
}

const ROOM_RULES: Record<
    MazeDifficulty,
    { count: [number, number]; maxLong: number; maxShort: number }
> = {
    easy: { count: [3, 5], maxLong: 4, maxShort: 3 },
    medium: { count: [2, 4], maxLong: 4, maxShort: 3 },
    hard: { count: [2, 3], maxLong: 3, maxShort: 2 },
};

const PLACE_ATTEMPTS_PER_ROOM = 12;

export function roomCells(room: MazeRoom): GridPoint[] {
    const out: GridPoint[] = [];

    for (let y = room.y; y < room.y + room.h; y++)
        for (let x = room.x; x < room.x + room.w; x++) out.push({ x, y });

    return out;
}

const apart = (a: MazeRoom, b: MazeRoom): boolean =>
    a.x + a.w < b.x ||
    b.x + b.w < a.x ||
    a.y + a.h < b.y ||
    b.y + b.h < a.y;

export function planRooms(
    grid: GridSize,
    difficulty: MazeDifficulty,
    rnd: Rng
): MazeRoom[] {
    const { count: [lo, hi], maxLong, maxShort } = ROOM_RULES[difficulty];

    const want = lo + randInt(rnd, hi - lo + 1);

    const rooms: MazeRoom[] = [];

    for (let i = 0; i < want * PLACE_ATTEMPTS_PER_ROOM && rooms.length < want; i++) {
        const long = 2 + randInt(rnd, maxLong - 1);

        const short = 2 + randInt(rnd, Math.min(long, maxShort) - 1);

        const [w, h] = rnd() < 0.5 ? [long, short] : [short, long];

        if (w > grid.cols || h > grid.rows) continue;

        const room: MazeRoom = {
            x: randInt(rnd, grid.cols - w + 1),
            y: randInt(rnd, grid.rows - h + 1),
            w,
            h,
        };

        if (!roomCells(room).every((c) => inShape(grid, c))) continue;

        if (rooms.every((other) => apart(room, other))) rooms.push(room);
    }

    return rooms;
}

export function repairConnectivity(
    grid: GridSize,
    walls: Set<string>,
    rnd: Rng
): void {
    const dsu = makeDsu();

    const closable = innerWallKeys(grid, walls);

    const closed = new Set(closable);

    for (const cell of mazeCells(grid))
        for (const n of orthoNeighbors(grid, cell))
            if (inShape(grid, n) && !closed.has(edgeKey(cell, n) as string))
                dsu.union(cellKey(cell), cellKey(n));

    for (const key of shuffled(rnd, closable)) {
        const [a, b] = edgeCells(key);

        if (dsu.union(cellKey(a), cellKey(b))) walls.delete(key);
    }
}

export function carveRooms(
    grid: GridSize,
    walls: Set<string>,
    rooms: MazeRoom[],
    rnd: Rng
): void {
    for (const room of rooms) {
        const inside = new Set(roomCells(room).map(cellKey));

        const perimeter: string[] = [];

        for (const cell of roomCells(room)) {
            for (const n of orthoNeighbors(grid, cell)) {
                const key = edgeKey(cell, n) as string;

                if (inside.has(cellKey(n))) {
                    walls.delete(key);
                } else if (inShape(grid, n)) {
                    walls.add(key);
                    perimeter.push(key);
                }
            }
        }

        const doors = Math.min(1 + randInt(rnd, 3), perimeter.length);

        for (const key of shuffled(rnd, perimeter).slice(0, doors))
            walls.delete(key);
    }

    repairConnectivity(grid, walls, rnd);
}
