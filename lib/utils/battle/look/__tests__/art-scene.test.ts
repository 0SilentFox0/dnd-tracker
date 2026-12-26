import { describe, expect, it } from 'vitest';

import { mapToArtScene } from '../art-scene';
import { paintCells } from '../paint';

import { DEFAULT_MAP_LOOK } from '@/lib/utils/battle/look/default-look';
import { deriveMechanics } from '@/lib/utils/battle/map-art';
import { decodeFloors } from '@/lib/utils/battle/map-art/floors';
import { CHUNK_SIDE } from '@/lib/utils/battle/map-storage/chunk-key';
import { emptyMaze } from '@/lib/utils/battle/modes/maze/constants';
import { shapeCells } from '@/lib/utils/battle/modes/maze/generation/shape';
import type { BattleMapConfig, MapLook } from '@/types/battle/grid';

const cellCode = (scene: ReturnType<typeof mapToArtScene>, x: number, y: number) => {
    const chunk = decodeFloors(scene.floors)[
        `${Math.floor(x / CHUNK_SIDE)}:${Math.floor(y / CHUNK_SIDE)}`
    ];

    return chunk?.[(y % CHUNK_SIDE) * CHUNK_SIDE + (x % CHUNK_SIDE)] ?? 0;
};

const mapOf = (
    over: Partial<Pick<BattleMapConfig, 'look' | 'walls' | 'maze'>>,
    cols = 8,
    rows = 8
) => ({ cols, rows, look: DEFAULT_MAP_LOOK, ...over });

describe('mapToArtScene', () => {
    it('is empty without a look', () => {
        const scene = mapToArtScene({ cols: 4, rows: 4, walls: ['1:1:e'] });

        expect(scene.walls).toEqual({});
        expect(scene.floors).toEqual({});
    });

    it('takes walls from map.walls with the look material', () => {
        const scene = mapToArtScene(mapOf({ walls: ['1:1:e'] }));

        expect(cellCode(scene, 3, 3)).toBe(DEFAULT_MAP_LOOK.floor);
        expect(scene.walls['1:1:e']).toBe(DEFAULT_MAP_LOOK.wall);
        expect(scene.wallThickness).toBe(0.125);
        expect(scene.hardEdges).toBe(true);
    });

    it('takes walls from a maze, reading the legacy maze look', () => {
        const scene = mapToArtScene({
            cols: 8,
            rows: 8,
            maze: { ...emptyMaze(), walls: ['2:2:s'], look: { floor: 5, wall: 'brick' } },
        });

        expect(scene.walls['2:2:s']).toBe('brick');
        expect(cellCode(scene, 0, 0)).toBe(5);
    });

    it('leaves closed doors out of the walls', () => {
        const map = { ...mapOf({ walls: ['1:1:e'] }), doors: { '3:3:e': { open: false } } };

        expect(Object.keys(mapToArtScene(map).walls)).toEqual(['1:1:e']);
    });

    it('applies zones (last zone wins) and paint', () => {
        const look: MapLook = {
            floor: 5,
            wall: 'brick',
            zones: [
                { rect: { x: 0, y: 0, w: 4, h: 4 }, floor: 6 },
                { rect: { x: 1, y: 1, w: 1, h: 1 }, floor: 7 },
            ],
        };

        const scene = mapToArtScene(mapOf({ look }));

        expect(cellCode(scene, 0, 0)).toBe(6);
        expect(cellCode(scene, 1, 1)).toBe(7);
        expect(cellCode(scene, 6, 6)).toBe(5);

        const painted = paintCells({ ...DEFAULT_MAP_LOOK, zones: [] }, [{ x: 17, y: 2 }], 7, {
            cols: 20,
            rows: 20,
        });

        const scene2 = mapToArtScene(mapOf({ look: painted }, 20, 20));

        expect(cellCode(scene2, 17, 2)).toBe(7);
        expect(cellCode(scene2, 16, 2)).toBe(DEFAULT_MAP_LOOK.floor);
    });

    it('blocks cells outside the inside mask', () => {
        const inside = shapeCells('circle', 9, 9) ?? undefined;

        const scene = mapToArtScene(mapOf({}, 9, 9), { inside });

        expect(cellCode(scene, 0, 0)).toBe(0);
        expect(scene.blocked['0:0']).toBeNull();
        expect(scene.blocked['4:4']).toBeUndefined();
    });

    it('derives the same walls and blocked cells for the mechanics', () => {
        const map = mapOf({ walls: ['4:4:e', '4:4:s'] }, 9, 9);

        const derived = deriveMechanics(
            mapToArtScene(map, { inside: shapeCells('diamond', 9, 9) ?? undefined }),
            map
        );

        expect(derived.walls).toEqual(['4:4:e', '4:4:s']);
        expect(derived.blocked).toContain('0:0');
        expect(derived.blocked).not.toContain('4:4');
    });

    it('adds the outer frame as walls of the look material', () => {
        const scene = mapToArtScene(mapOf({}, 3, 2), { frame: true });

        expect(Object.keys(scene.walls)).toHaveLength(2 * (3 + 2));
        expect(new Set(Object.values(scene.walls))).toEqual(
            new Set([DEFAULT_MAP_LOOK.wall])
        );
    });
});
