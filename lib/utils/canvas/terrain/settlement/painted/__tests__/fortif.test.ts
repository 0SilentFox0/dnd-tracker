import { describe, expect, it } from 'vitest';

import { paintCtx, ys } from '@/lib/utils/canvas/terrain/settlement/painted/__tests__/support';
import { drawGateOblique, drawTowerOblique, drawWallSegmentOblique } from '@/lib/utils/canvas/terrain/settlement/painted/fortif';
import { liftSu, TOWER_HT } from '@/lib/utils/terrain/settlement/oblique';

describe('painted fortifications', () => {
    it('draws a conical tower roof above the wall top by the cone height', () => {
        const { p, rec } = paintCtx();

        drawTowerOblique(p, { id: 1, x: 200, y: 300, r: 9.5, cone: true, roof: 'slate' });

        const apex = 300 - liftSu(TOWER_HT) - 9.5 * 2.1;

        expect(Math.min(...ys(rec.calls))).toBeCloseTo(apex);
    });

    it('draws a crenellated tower top without a cone', () => {
        const { p, rec } = paintCtx();

        drawTowerOblique(p, { id: 1, x: 200, y: 300, r: 9.5 });
        expect(Math.min(...ys(rec.calls))).toBeGreaterThan(300 - liftSu(TOWER_HT) - 9.5 - 1);
    });

    it('draws the stone courses of a wall that runs east-west and none for a north-south one', () => {
        const ew = paintCtx();

        drawWallSegmentOblique(ew.p, [100, 100], [140, 100], 15, false);

        const ns = paintCtx();

        drawWallSegmentOblique(ns.p, [100, 100], [100, 140], 15, false);

        const courses = (c: ReturnType<typeof paintCtx>) => c.rec.calls.filter((x) => x.name === 'moveTo' && Math.abs((x.args[1] as number) - (104.6 - 15 * 0.33)) < 1e-6).length;

        expect(courses(ew)).toBe(1);
        expect(courses(ns)).toBe(0);
    });

    it('adds merlons only when asked', () => {
        const plain = paintCtx();

        drawWallSegmentOblique(plain.p, [100, 100], [140, 100], 15, false);

        const cren = paintCtx();

        drawWallSegmentOblique(cren.p, [100, 100], [140, 100], 15, true);
        expect(cren.rec.calls.filter((c) => c.name === 'fillRect').length).toBeGreaterThan(plain.rec.calls.filter((c) => c.name === 'fillRect').length);
    });

    it('draws a gate with its arch on a face turned towards the viewer', () => {
        const { p, rec } = paintCtx();

        drawGateOblique(p, { id: 2, x: 300, y: 300, a: Math.PI / 2 });
        expect(rec.calls.some((c) => c.name === 'quadraticCurveTo')).toBe(true);
    });
});
