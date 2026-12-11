import { describe, expect, it } from 'vitest';

import { fitPaint, lookFloorGrid, paintCells, paintRect } from '../look-paint';

import { FLOOR_MATERIALS } from '@/lib/constants/map-art/materials';
import type { MazeLook } from '@/types/battle-grid';

const [A, B] = [FLOOR_MATERIALS[0].code, FLOOR_MATERIALS[1].code];

const base: MazeLook = { floor: A, wall: 'stone' };

const floorAt = (l: MazeLook, x: number, y: number) => lookFloorGrid(l)(x, y);

const dims = { cols: 40, rows: 40 };

describe('look paint', () => {
    it('paints one cell and floorAt returns the code only there', () => {
        const look = paintCells(base, [{ x: 3, y: 4 }], B, dims);

        expect(floorAt(look, 3, 4)).toBe(B);
        expect(floorAt(look, 4, 4)).toBe(A);
        expect(Object.keys(look.paint ?? {})).toEqual(['0:0']);
    });

    it('paints a rect across a chunk border', () => {
        const look = paintRect(base, { x: 15, y: 0, w: 3, h: 2 }, B, dims);

        expect(Object.keys(look.paint ?? {}).sort()).toEqual(['0:0', '1:0']);

        for (const x of [15, 16, 17]) expect(floorAt(look, x, 1)).toBe(B);

        expect(floorAt(look, 18, 1)).toBe(A);
    });

    it('paint wins over legacy zones, zones over floor', () => {
        const zoned: MazeLook = {
            ...base,
            zones: [{ rect: { x: 0, y: 0, w: 4, h: 4 }, floor: B }],
        };

        const look = paintCells(zoned, [{ x: 1, y: 1 }], A, dims);

        expect(floorAt(look, 1, 1)).toBe(A);
        expect(floorAt(look, 2, 2)).toBe(B);
        expect(floorAt(look, 9, 9)).toBe(A);
    });

    it('erasing the last painted cell drops paint', () => {
        const painted = paintCells(base, [{ x: 0, y: 0 }], B, dims);

        expect(paintCells(painted, [{ x: 0, y: 0 }], 0, dims)).not.toHaveProperty('paint');
    });

    it('ignores cells outside the map', () => {
        expect(paintCells(base, [{ x: 40, y: 0 }], B, dims)).not.toHaveProperty('paint');
    });

    it('fitPaint clears cells beyond the size and drops empty chunks', () => {
        const look = paintCells(base, [{ x: 2, y: 2 }, { x: 20, y: 20 }], B, dims);

        const fitted = fitPaint(look.paint, 10);

        expect(Object.keys(fitted ?? {})).toEqual(['0:0']);
        expect(fitPaint(paintCells(base, [{ x: 20, y: 20 }], B, dims).paint, 10)).toBeUndefined();
    });

    it('lookFloorGrid is cached by look identity', () => {
        const look = paintCells(base, [{ x: 0, y: 0 }], B, dims);

        expect(lookFloorGrid(look)).toBe(lookFloorGrid(look));
        expect(lookFloorGrid({ ...look })).not.toBe(lookFloorGrid(look));
    });
});
