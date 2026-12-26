import { describe, expect, it } from 'vitest';

import { mapToArtScene } from '../art-scene';
import { mapLookOf, OVERLAY_LOOK } from '../map-look';
import { lookFloorGrid, paintCells } from '../paint';

import { DEFAULT_ART } from '@/lib/constants/map-art/default-art';
import { floorMaterial } from '@/lib/constants/map-art/materials';
import { mapLookSchema } from '@/lib/schemas/maps/look-parts';
import { decodeFloors } from '@/lib/utils/battle/map-art/floors';
import { CHUNK_SIDE } from '@/lib/utils/battle/map-storage/chunk-key';
import type { MapLook } from '@/types/battle/grid';

const DIMS = { cols: 6, rows: 6 };

const painted = (scene: ReturnType<typeof mapToArtScene>) =>
    Object.entries(decodeFloors(scene.floors)).flatMap(([key, chunk]) => {
        const [cx, cy] = key.split(':').map(Number);

        return [...chunk].flatMap((code, i) =>
            code
                ? [`${cx * CHUNK_SIDE + (i % CHUNK_SIDE)}:${cy * CHUNK_SIDE + Math.floor(i / CHUNK_SIDE)}`]
                : []
        );
    });

const onePainted = paintCells(OVERLAY_LOOK, [{ x: 2, y: 2 }], 7, DIMS);

/** What one painted cell stored before the fix: the stone default as the floor of the whole map. */
const legacy: MapLook = { floor: 1, wall: 'stone', paint: onePainted.paint };

describe('a painted cell of a maze', () => {
    // maze looks are full looks: the default floor and walls were written on purpose, with or without `zones`
    it.each([
        ['generated', { floor: 1, wall: 'stone', zones: [] }],
        ['stored without zones', { floor: 1, wall: 'stone' }],
    ] satisfies [string, MapLook][])('keeps floor and walls (%s)', (_, look) => {
        const painted = paintCells(look, [{ x: 2, y: 2 }], 7, DIMS);

        const read = mapLookOf({ maze: { look: painted } as never })!;

        expect(read.wall).toBe('stone');
        expect(lookFloorGrid(read)(0, 0)).toBe(1);
        expect(lookFloorGrid(read)(2, 2)).toBe(7);
    });
});

describe('the default art', () => {
    it('names the catalog tile without loading the catalog', () => {
        expect(floorMaterial(DEFAULT_ART.floor)?.key).toBe('stone-floor');
    });
});

describe('a painted cell over the map picture', () => {
    it.each([
        ['new', onePainted],
        ['stored before the fix', legacy],
    ])('covers only itself (%s)', (_, look) => {
        const scene = mapToArtScene({ ...DIMS, look, walls: ['1:1:e'], blocked: ['4:4'] });

        expect(painted(scene)).toEqual(['2:2']);
        expect(scene.walls).toEqual({});
        expect(scene.blocked).toEqual({});
    });

    it('keeps the blocked mark on a painted blocked cell', () => {
        const scene = mapToArtScene({ ...DIMS, look: onePainted, blocked: ['2:2', '4:4'] });

        expect(scene.blocked).toEqual({ '2:2': null });
    });

    it('keeps the blocked marks when the whole floor is replaced', () => {
        const scene = mapToArtScene({
            ...DIMS,
            look: { floor: 7, wall: 'stone', zones: [] },
            blocked: ['4:4'],
        });

        expect(scene.blocked).toEqual({ '4:4': null });
    });

    it('passes the schema, a real floor code and material still required otherwise', () => {
        expect(mapLookSchema.safeParse(onePainted).success).toBe(true);
        expect(mapLookSchema.safeParse({ floor: 9999, wall: '' }).success).toBe(false);
        expect(mapLookSchema.safeParse({ floor: 0, wall: 'nope' }).success).toBe(false);
    });

    it('reads a stored one-cell look as an overlay, with a stable object', () => {
        const map = { look: legacy };

        expect(lookFloorGrid(mapLookOf(map)!)(0, 0)).toBe(0);
        expect(mapLookOf(map)).toBe(mapLookOf(map));
    });

    it.each([
        ['filled by the DM', { floor: 1, wall: 'stone', zones: [] }],
        ['filled, then painted', { ...legacy, zones: [] }],
        ['another floor', { ...legacy, floor: 7 }],
    ] satisfies [string, MapLook][])('leaves a chosen floor alone: %s', (_, look) => {
        expect(mapLookOf({ look })).toBe(look);
    });
});
