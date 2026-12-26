import { describe, expect, it } from 'vitest';

import { drawRoofPart } from '@/lib/utils/canvas/terrain/settlement/buildings/roofs';
import { facadePatterns, makeHouse, paintCtx, ys } from '@/lib/utils/canvas/terrain/settlement/painted/__tests__/support';
import { drawBuildingOblique } from '@/lib/utils/canvas/terrain/settlement/painted/building';
import { facadeFor } from '@/lib/utils/canvas/terrain/settlement/painted/facade';
import { liftSu } from '@/lib/utils/terrain/settlement/oblique';

const wallFills = (b: ReturnType<typeof makeHouse>, fac: ReturnType<typeof facadePatterns>) => {
    const { p, rec } = paintCtx();

    drawBuildingOblique(p, b, fac);

    return rec.sets.filter((s) => s.prop === 'fillStyle' && s.value === fac[facadeFor(b)]).length;
};

describe('drawBuildingOblique', () => {
    it('paints a single south wall for an unrotated hip house', () => {
        const fac = facadePatterns();

        expect(wallFills(makeHouse({ hip: true }), fac)).toBe(1);
    });

    it('paints two walls for a house rotated by 30 degrees', () => {
        const fac = facadePatterns();

        expect(wallFills(makeHouse({ hip: true, a: Math.PI / 6 }), fac)).toBe(2);
    });

    it('lifts the roof planes by the wall height', () => {
        const part = { x: 100, y: 100, w: 24, h: 16, a: 0, hip: true, rk: 'slate' as const };

        const b = { rk: 'slate' as const, ox: 0, oy: 0, ps: 0.1, tint: '#888', wear: false };

        const flat = paintCtx();

        drawRoofPart(flat.p, part, b);

        const lifted = paintCtx();

        drawRoofPart(lifted.p, part, b, { eave: liftSu(1), ridge: 0 });

        expect(Math.min(...ys(lifted.rec.calls))).toBeCloseTo(Math.min(...ys(flat.rec.calls)) - liftSu(1));
    });

    it('leaves a plain roof part untouched without a lift', () => {
        const part = { x: 100, y: 100, w: 24, h: 16, a: 0, hip: true, rk: 'slate' as const };

        const b = { rk: 'slate' as const, ox: 0, oy: 0, ps: 0.1, tint: '#888', wear: false };

        const a = paintCtx();

        const c = paintCtx();

        drawRoofPart(a.p, part, b);
        drawRoofPart(c.p, part, b, undefined);
        expect(a.rec.hash()).toBe(c.rec.hash());
    });

    it('raises the ridge above the eaves', () => {
        const part = { x: 100, y: 100, w: 24, h: 16, a: 0, hip: false, rk: 'slate' as const };

        const b = { rk: 'slate' as const, ox: 0, oy: 0, ps: 0.1, tint: '#888', wear: false };

        const lifted = paintCtx();

        drawRoofPart(lifted.p, part, b, { eave: 10, ridge: 5 });
        expect(ys(lifted.rec.calls)).toContain(100 - 10 - 5);

        const low = paintCtx();

        drawRoofPart(low.p, part, b, { eave: 10, ridge: 0 });
        expect(ys(low.rec.calls)).not.toContain(100 - 10 - 5);
    });
});
