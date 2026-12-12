import { describe, expect, it } from 'vitest';

import { DEFAULT_MAZE_LOOK, lookOf, mazeToArtScene } from '../look';

import { paintCells } from '@/lib/utils/battle/look/paint';
import { deriveMechanics } from '@/lib/utils/battle/map-art';
import { decodeFloors } from '@/lib/utils/battle/map-art/floors';
import { CHUNK_SIDE } from '@/lib/utils/battle/map-storage/chunk-key';
import { emptyMaze } from '@/lib/utils/battle/modes/maze/constants';
import type { MazeConfig } from '@/types/battle-grid';

const cellCode = (
    scene: ReturnType<typeof mazeToArtScene>,
    x: number,
    y: number
): number => {
    const chunk = decodeFloors(scene.floors)[
        `${Math.floor(x / CHUNK_SIDE)}:${Math.floor(y / CHUNK_SIDE)}`
    ];

    return chunk?.[(y % CHUNK_SIDE) * CHUNK_SIDE + (x % CHUNK_SIDE)] ?? 0;
};

const mapOf = (maze: Partial<MazeConfig>, cols = 8, rows = 8) => ({
    cols,
    rows,
    maze: { ...emptyMaze(), ...maze },
});

describe('mazeToArtScene', () => {
    it('falls back to the default look', () => {
        expect(lookOf({})).toBe(DEFAULT_MAZE_LOOK);

        const scene = mazeToArtScene(mapOf({ walls: ['1:1:e'] }));

        expect(cellCode(scene, 3, 3)).toBe(DEFAULT_MAZE_LOOK.floor);
        expect(scene.walls['1:1:e']).toBe(DEFAULT_MAZE_LOOK.wall);
    });

    it('halves the wall thickness for mazes', () => {
        expect(mazeToArtScene(mapOf({})).wallThickness).toBe(0.125);
    });

    it('applies the floor, wall material and zones (last zone wins)', () => {
        const scene = mazeToArtScene(
            mapOf({
                walls: ['2:2:s'],
                look: {
                    floor: 5,
                    wall: 'brick',
                    zones: [
                        { rect: { x: 0, y: 0, w: 4, h: 4 }, floor: 6 },
                        { rect: { x: 1, y: 1, w: 1, h: 1 }, floor: 7 },
                    ],
                },
            })
        );

        expect(cellCode(scene, 0, 0)).toBe(6);
        expect(cellCode(scene, 1, 1)).toBe(7);
        expect(cellCode(scene, 6, 6)).toBe(5);
        expect(scene.walls['2:2:s']).toBe('brick');
    });

    it('leaves cells outside the shape empty and blocked', () => {
        const scene = mazeToArtScene(mapOf({ shape: 'circle' }, 9, 9));

        expect(cellCode(scene, 0, 0)).toBe(0);
        expect(scene.blocked['0:0']).toBeNull();
        expect(cellCode(scene, 4, 4)).toBe(DEFAULT_MAZE_LOOK.floor);
        expect(scene.blocked['4:4']).toBeUndefined();
    });

    it('derives the same walls and the shape blocked cells for the mechanics', () => {
        const map = mapOf(
            { shape: 'diamond', walls: ['4:4:e', '4:4:s'] },
            9,
            9
        );

        const derived = deriveMechanics(mazeToArtScene(map), map);

        expect(derived.walls).toEqual(['4:4:e', '4:4:s']);
        expect(derived.blocked).toContain('0:0');
        expect(derived.blocked).not.toContain('4:4');
    });

    it('adds the outer frame as walls of the look material', () => {
        const scene = mazeToArtScene(mapOf({}, 3, 2), { frame: true });

        const frame = Object.keys(scene.walls);

        expect(frame).toHaveLength(2 * (3 + 2));
        expect(new Set(Object.values(scene.walls))).toEqual(
            new Set([DEFAULT_MAZE_LOOK.wall])
        );
    });

    it('reads paint over the floor', () => {
        const look = paintCells(DEFAULT_MAZE_LOOK, [{ x: 17, y: 2 }], 7, { cols: 20, rows: 20 });

        const scene = mazeToArtScene(mapOf({ look }, 20, 20));

        expect(cellCode(scene, 17, 2)).toBe(7);
        expect(cellCode(scene, 16, 2)).toBe(DEFAULT_MAZE_LOOK.floor);
    });
});
