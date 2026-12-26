import { describe, expect, it } from 'vitest';

import { allReachExit } from '../connectivity';
import { mulberry32 } from '../rng';
import { type MazeSetupInput, mazeSetupMap, scatterMazeLights } from '../setup';

import { DEFAULT_MAP_BACKGROUND, MAZE_SHAPES, ParticipantSide } from '@/lib/constants/battle';
import { placed } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { cellKey } from '@/lib/utils/battle/grid/geometry';
import { DEFAULT_MAP_LOOK } from '@/lib/utils/battle/look/default-look';
import { mazeCells, mazeGridOf } from '@/lib/utils/battle/modes/maze/grid';
import { placeMazeParticipants } from '@/lib/utils/battle/modes/maze/movement/movement';
import { inStartZone, isStartCell } from '@/lib/utils/battle/modes/maze/walls';
import type { BattleMapConfig } from '@/types/battle/grid';

const BASE = { cols: 12, rows: 8, background: DEFAULT_MAP_BACKGROUND } as BattleMapConfig;

const input = (over: Partial<MazeSetupInput> = {}): MazeSetupInput => ({
    size: 14,
    shape: 'square',
    difficulty: 'medium',
    teleportPairs: 1,
    fogPatches: 2,
    look: DEFAULT_MAP_LOOK,
    lamps: { preset: 'torch', count: 3 },
    ...over,
});

const built = (over: Partial<MazeSetupInput> = {}, seed = 7) => {
    const out = mazeSetupMap(BASE, input(over), seed);

    if ('error' in out) throw new Error(out.error);

    return out;
};

describe('mazeSetupMap', () => {
    it('builds a plain-grid square maze without a background', () => {
        const map = built();

        expect(map).toMatchObject({ cols: 14, rows: 14, plainGrid: true, background: null });
        expect(map.maze?.walls.length).toBeGreaterThan(0);
        expect(map.maze?.look?.floor).toBe(DEFAULT_MAP_LOOK.floor);
        expect(map.maze?.exit).toBeTruthy();
        expect(inStartZone(map.maze!, map.maze!.exit!)).toBe(false);
    });

    it('always writes lights and clears stale paint and zones', () => {
        const look = {
            ...DEFAULT_MAP_LOOK,
            lights: [{ x: 1, y: 1, radius: 3, color: '#fff', intensity: 1, flicker: 0 }],
            paint: 'stale',
            zones: [{ x: 0, y: 0, w: 2, h: 2, floor: 3 }],
        } as unknown as MazeSetupInput['look'];

        const out = built({ look, lamps: { preset: 'torch', count: 0 } }).maze?.look;

        expect(out?.lights).toEqual([]);
        expect(out?.paint).toBeUndefined();
        expect(out?.zones).toEqual([]);
    });

    it('reaches the exit from every cell of the shape', () => {
        for (const shape of MAZE_SHAPES) {
            const grid = mazeGridOf(built({ shape }))!;

            expect(allReachExit(grid, mazeCells(grid))).toBe(true);
        }
    });

    it('is deterministic per seed', () => {
        expect(built({}, 3)).toEqual(built({}, 3));
        expect(built({}, 3).maze?.walls).not.toEqual(built({}, 4).maze?.walls);
    });

    it('blocks cells outside a non-square shape', () => {
        expect(built({ shape: 'circle' }).blocked?.length).toBeGreaterThan(0);
    });
});

describe('scatterMazeLights', () => {
    const grid = mazeGridOf(built())!;

    it('places at most count unique lights inside the shape', () => {
        const lights = scatterMazeLights(grid, 'lantern', 5, mulberry32(1));

        expect(lights).toHaveLength(5);
        expect(new Set(lights.map(cellKey)).size).toBe(5);
        expect(lights.every((l) => l.radius === 7)).toBe(true);
    });

    it('places none for count 0', () => {
        expect(scatterMazeLights(grid, 'torch', 0, mulberry32(1))).toEqual([]);
    });
});

describe('start placement on a setup maze', () => {
    it('puts heroes on start cells inside the shape', () => {
        const grid = mazeGridOf(built({ shape: 'circle' }))!;

        const out = placeMazeParticipants(grid, [
            placed('a1', { side: ParticipantSide.ALLY }),
            placed('a2', { side: ParticipantSide.ALLY }),
        ]);

        const inside = new Set(mazeCells(grid).map(cellKey));

        for (const p of out) {
            const at = p.battleData.position!;

            expect(inside.has(cellKey(at))).toBe(true);
            expect(isStartCell(grid, at)).toBe(true);
        }
    });
});
