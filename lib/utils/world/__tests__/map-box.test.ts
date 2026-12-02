import { describe, expect, it } from 'vitest';

import {
    mapBoxLayout,
    rectContains,
    visibleMapRect,
} from '@/lib/utils/world/map-box';

describe('mapBoxLayout', () => {
    it('has no crop and unit minZoom outside cover mode', () => {
        const l = mapBoxLayout({ width: 400, height: 200 }, 1, false);

        expect(l.crop).toBeUndefined();
        expect(l.minZoom).toBe(1);
    });

    it('crops and lowers minZoom in cover mode', () => {
        const l = mapBoxLayout({ width: 400, height: 200 }, 2, true);

        expect(l.crop).toBeDefined();
        expect(l.minZoom).toBeLessThanOrEqual(1);
    });

    it('keeps minZoom 1 for an empty size', () => {
        expect(mapBoxLayout({ width: 0, height: 0 }, 1, true).minZoom).toBe(1);
    });
});

describe('visibleMapRect', () => {
    const sheet = {
        left: 0,
        top: 0,
        right: 100,
        bottom: 100,
        width: 100,
        height: 100,
    };

    it('returns the sheet rect without a clip', () => {
        expect(
            visibleMapRect(sheet, { zoom: 2, offset: { x: 5, y: 5 } }, null)
        ).toBe(sheet);
    });

    it('intersects the zoomed sheet with the clip', () => {
        const r = visibleMapRect(
            sheet,
            { zoom: 2, offset: { x: -50, y: 0 } },
            { left: 0, top: 0, right: 80, bottom: 300 }
        );

        expect(r).toEqual({ left: 0, right: 80, top: 0, bottom: 200 });
    });
});

describe('rectContains', () => {
    it('is inclusive on the edges', () => {
        const r = { left: 0, right: 10, top: 0, bottom: 10 };

        expect(rectContains(r, 10, 0)).toBe(true);
        expect(rectContains(r, 11, 0)).toBe(false);
    });
});
