import { describe, expect, it } from 'vitest';

import { allReachExit, mazeDistances } from '../connectivity';
import { generateMaze } from '../generate';
import { shapeCells, shapeOutside } from '../shape';

import { MAZE_SHAPES } from '@/lib/constants/battle';
import { cellKey, parseCellKey } from '@/lib/utils/battle/grid/geometry';
import { mazeGridOf } from '@/lib/utils/battle/modes/maze/grid';
import { edgeCells } from '@/lib/utils/battle/modes/maze/walls';
import type { BattleMapConfig, MazeShape } from '@/types/battle/grid';

const SIZE = 17;

function build(shape: MazeShape, seed = 5) {
    const inside = shapeCells(shape, SIZE, SIZE);

    const cells = [...(inside ?? [])].map(parseCellKey);

    const starts = cells.length
        ? cells
              .filter((c) => c.x === Math.min(...cells.map((k) => k.x)))
              .slice(0, 2)
        : [{ x: 0, y: 0 }];

    const maze = generateMaze({
        grid: { cols: SIZE, rows: SIZE },
        shape,
        difficulty: 'medium',
        teleportPairs: 2,
        fogPatches: 3,
        exit: null,
        positions: [],
        starts,
        seed,
    });

    if ('error' in maze) throw new Error(maze.error);

    const map = {
        cols: SIZE,
        rows: SIZE,
        maze,
    } as unknown as BattleMapConfig;

    return { maze, grid: mazeGridOf(map)!, starts, inside };
}

describe('maze shapes', () => {
    it('square has no mask, others are a connected proper subset', () => {
        expect(shapeCells('square', SIZE, SIZE)).toBeNull();

        for (const shape of MAZE_SHAPES.filter((s) => s !== 'square')) {
            const inside = shapeCells(shape, SIZE, SIZE)!;

            expect(inside.size).toBeGreaterThan(SIZE * 2);
            expect(inside.size).toBeLessThan(SIZE * SIZE);
            expect(shapeOutside(shape, SIZE, SIZE).length).toBe(
                SIZE * SIZE - inside.size
            );
        }
    });

    it.each(MAZE_SHAPES.filter((s) => s !== 'square'))(
        '%s: every inside cell is reachable, outside is sealed',
        (shape) => {
            const { grid, starts, inside } = build(shape);

            const dist = mazeDistances(grid, starts);

            for (const key of inside!) expect(dist.has(key)).toBe(true);

            expect(dist.size).toBe(inside!.size);
        }
    );

    it.each(MAZE_SHAPES.filter((s) => s !== 'square'))(
        '%s: exit, teleports and fog stay inside',
        (shape) => {
            const { maze, inside, grid, starts } = build(shape);

            expect(inside!.has(cellKey(maze.exit!))).toBe(true);

            for (const c of maze.teleports.flat())
                expect(inside!.has(cellKey(c))).toBe(true);

            for (const k of maze.fog) expect(inside!.has(k)).toBe(true);

            expect(allReachExit(grid, starts)).toBe(true);
        }
    );

    it('no wall between two inside cells is opened to the outside', () => {
        const { maze, inside } = build('circle');

        const walls = new Set(maze.walls);

        for (const key of walls) {
            const [a, b] = edgeCells(key);

            if (inside!.has(cellKey(a)) && inside!.has(cellKey(b))) continue;

            expect(walls.has(key)).toBe(true);
        }
    });

    it('is deterministic per seed and keeps the shape on the config', () => {
        expect(build('circle', 9).maze).toEqual(build('circle', 9).maze);
        expect(build('circle').maze.shape).toBe('circle');
        expect(build('square').maze.shape).toBeUndefined();
    });
});
