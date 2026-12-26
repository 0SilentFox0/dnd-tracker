import { describe, expect, it } from 'vitest';

import { area, catmull, clipHalf, insetConvex, samples, satOverlap } from '@/lib/utils/terrain/settlement/geometry';
import type { Pt } from '@/types/maps/terrain';

const sq = (x: number, y: number, s: number): Pt[] => [
    [x, y],
    [x + s, y],
    [x + s, y + s],
    [x, y + s],
];

describe('settlement geometry', () => {
    it('insetConvex shrinks a square and rejects a collapse', () => {
        expect(Math.abs(area(insetConvex(sq(0, 0, 10), 2)!))).toBeCloseTo(36, 6);
        expect(insetConvex(sq(0, 0, 10), 6)).toBeNull();
    });

    it('clipHalf along the diagonal halves the area', () => {
        const half = clipHalf(sq(0, 0, 10), 1, 1, 10);

        expect(Math.abs(area(half))).toBeCloseTo(50, 6);
    });

    it('satOverlap treats touching as apart and overlap as hit', () => {
        expect(satOverlap(sq(0, 0, 10), sq(10, 0, 10))).toBe(false);
        expect(satOverlap(sq(0, 0, 10), sq(9.9, 0, 10))).toBe(true);

        const c = Math.SQRT1_2;

        const diamond: Pt[] = [
            [20, 20 - 5 / c],
            [20 + 5 / c, 20],
            [20, 20 + 5 / c],
            [20 - 5 / c, 20],
        ];

        expect(satOverlap(sq(0, 0, 10), diamond)).toBe(false);
    });

    it('catmull keeps the segment and the last point', () => {
        const out = catmull(
            [
                [0, 0],
                [10, 0],
            ],
            2
        );

        expect(out.every((p) => Math.abs(p[1]) < 1e-9)).toBe(true);
        expect(out[out.length - 1]).toEqual([10, 0]);
    });

    it('samples contains the centroid and every vertex', () => {
        const p = sq(0, 0, 14);

        const s = samples(p, 7);

        expect(s).toContainEqual([7, 7]);

        for (const v of p) expect(s).toContainEqual(v);
    });
});
