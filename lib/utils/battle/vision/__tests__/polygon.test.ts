import { describe, expect, it } from 'vitest';

import { visibilityPolygon } from '../polygon';

const inside = (poly: { x: number; y: number }[], x: number, y: number) => {
    let hit = false;

    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const a = poly[i];

        const b = poly[j];

        if (
            a.y > y !== b.y > y &&
            x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x
        )
            hit = !hit;
    }

    return hit;
};

describe('visibilityPolygon', () => {
    it('open field is a disc-like area reaching the radius', () => {
        const poly = visibilityPolygon({ x: 0, y: 0 }, [], 100);

        expect(inside(poly, 90, 0)).toBe(true);
        expect(inside(poly, 0, -90)).toBe(true);
        expect(inside(poly, 150, 0)).toBe(false);
    });

    it('a wall casts a shadow behind it', () => {
        const poly = visibilityPolygon(
            { x: 0, y: 0 },
            [{ a: { x: 50, y: -40 }, b: { x: 50, y: 40 } }],
            200
        );

        expect(inside(poly, 40, 0)).toBe(true);
        expect(inside(poly, 120, 0)).toBe(false);
        expect(inside(poly, 0, 120)).toBe(true);
    });

    it('ignores walls farther than the radius', () => {
        const poly = visibilityPolygon(
            { x: 0, y: 0 },
            [{ a: { x: 900, y: -40 }, b: { x: 900, y: 40 } }],
            100
        );

        expect(inside(poly, 90, 0)).toBe(true);
    });
});
