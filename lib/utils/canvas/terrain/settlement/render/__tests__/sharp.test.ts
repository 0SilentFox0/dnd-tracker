import { describe, expect, it } from 'vitest';

import { needsSharp, visibleRectSu } from '@/lib/utils/canvas/terrain/settlement/render/sharp';

describe('needsSharp', () => {
    it('triggers only above 1.25x the content resolution', () => {
        expect(needsSharp({ x: 0, y: 0, zoom: 0.8 }, 2.5, 2)).toBe(false);
        expect(needsSharp({ x: 0, y: 0, zoom: 1 }, 2.5, 2)).toBe(false);
        expect(needsSharp({ x: 0, y: 0, zoom: 1.01 }, 2.5, 2)).toBe(true);
    });
});

describe('visibleRectSu', () => {
    const bounds = { w: 1400, h: 1000 };

    it('converts the screen to su at zoom x2', () => {
        expect(visibleRectSu({ x: 500, y: 250, zoom: 2 }, { w: 1000, h: 500 }, 2.5, bounds)).toEqual({ x: 200, y: 100, w: 200, h: 100 });
    });

    it('clips to the settlement', () => {
        const r = visibleRectSu({ x: -300, y: 2400, zoom: 1 }, { w: 1000, h: 500 }, 2.5, bounds);

        expect(r.x).toBe(0);
        expect(r.x + r.w).toBeLessThanOrEqual(1400);
        expect(r.y + r.h).toBeLessThanOrEqual(1000);
    });
});
