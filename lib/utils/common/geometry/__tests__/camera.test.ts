import { describe, expect, it } from 'vitest';

import {
    aimCamera,
    clampAxisOffset,
    clampOffset,
    IDENTITY,
    panCamera,
    sheetLimits,
    toContent,
    toScreen,
    wheelDeltaPx,
    wheelFactor,
    wheelSwipe,
    zoomCamera,
} from '@/lib/utils/common/geometry/camera';

const bounds = { min: 1, max: 3 };

const sheet = sheetLimits(bounds, 100, 100);

describe('camera', () => {
    it('goes from the content to the screen and back', () => {
        const cam = { zoom: 1.7, x: 12, y: -7 };

        const p = toContent(cam, toScreen(cam, { x: 33, y: 44 }));

        expect(p.x).toBeCloseTo(33, 9);
        expect(p.y).toBeCloseTo(44, 9);
    });

    it('keeps the zoom in the limits and the sheet covered', () => {
        expect(zoomCamera(IDENTITY, 10, { x: 0, y: 0 }, sheet).zoom).toBe(3);
        expect(clampOffset(50, 2, 100)).toBe(0);
        expect(clampOffset(-500, 2, 100)).toBe(-100);
    });

    it('keeps the content under the pointer in its place', () => {
        expect(zoomCamera(IDENTITY, 2, { x: 50, y: 50 }, sheet)).toEqual({
            zoom: 2,
            x: -50,
            y: -50,
        });
    });

    it('holds the camera even when the zoom has nowhere to go', () => {
        expect(
            zoomCamera({ zoom: 3, x: 40, y: -900 }, 2, { x: 0, y: 0 }, sheet)
        ).toEqual({ zoom: 3, x: 40, y: -250 });
    });

    it('pans as far as the limits let it', () => {
        expect(panCamera({ zoom: 2, x: -50, y: -50 }, 20, -90, sheet)).toEqual({
            zoom: 2,
            x: -30,
            y: -140,
        });
    });

    it('lets a cropped map pan to both edges at default zoom', () => {
        expect(clampOffset(500, 1, 400, 50)).toBe(50);
        expect(clampOffset(-500, 1, 400, 50)).toBe(-50);
        expect(clampOffset(-500, 0.5, 400, 50)).toBe(100);
        expect(
            aimCamera(
                { x: 0, y: 300 },
                { x: 200, y: 150 },
                1,
                sheetLimits({ ...bounds, crop: { x: 50, y: 0 } }, 400, 300)
            )
        ).toEqual({
            zoom: 1,
            x: 50,
            y: 0,
        });
    });

    it.each([
        [0, 0],
        [400, 0],
        [0, 300],
        [400, 300],
    ])('the wheel brings the corner %d:%d of a cropped map closer under the cursor', (x, y) => {
        const limits = sheetLimits({ ...bounds, crop: { x: 50, y: 0 } }, 400, 300);

        // the cropped edge is dragged into the visible part first
        let cam = panCamera(IDENTITY, x ? -999 : 999, 0, limits);

        const cursor = toScreen(cam, { x, y });

        for (let i = 0; i < 20; i++) cam = zoomCamera(cam, 1.1, cursor, limits);

        expect(cam.zoom).toBe(bounds.max);
        expect(toContent(cam, cursor).x).toBeCloseTo(x, 6);
        expect(toContent(cam, cursor).y).toBeCloseTo(y, 6);
    });

    it('brings a point to the middle of the sheet', () => {
        const middle = { x: 50, y: 50 };

        expect(aimCamera(middle, middle, 2, sheet)).toEqual({
            zoom: 2,
            x: -50,
            y: -50,
        });
    });

    it('takes one notch per wheel event, whatever its size', () => {
        expect(wheelFactor({ deltaY: -3 })).toBe(1.1);
        expect(wheelFactor({ deltaY: 400 })).toBe(1 / 1.1);
    });
});

describe('clampAxisOffset', () => {
    const cases: [string, number, number, number, number, number, number][] = [
        ['centres content narrower than avail', 50, 400, 300, 0, 0, 50],
        ['clamps to the near edge', 50, 400, 800, 0, 0, 0],
        ['clamps to the far edge', -999, 400, 800, 0, 0, -400],
        ['inset lets pan reach the cropped edge', 500, 1200, 1200, 100, 0, 100],
        ['inset far edge', -500, 1200, 1200, 100, 0, -100],
        ['pad widens the bounds', -999, 1000, 1500, 0, 20, -520],
    ];

    it.each(cases)('%s', (_n, offset, avail, span, inset, pad, expected) => {
        expect(clampAxisOffset(offset, avail, span, inset, pad)).toBe(expected);
    });

    it('matches clampOffset in crop mode', () => {
        for (const zoom of [0.5, 1, 1.5, 3])
            for (const crop of [0, 40, 150])
                for (const o of [-900, -120, 0, 35, 500])
                    expect(
                        clampAxisOffset(o, 400, zoom * 400, crop)
                    ).toBeCloseTo(clampOffset(o, zoom, 400, crop), 9);
    });
});

describe('wheelDeltaPx', () => {
    it('passes pixel deltas through and caps them', () => {
        expect(wheelDeltaPx({ deltaY: 30, deltaMode: 0 })).toBe(30);
        expect(wheelDeltaPx({ deltaY: 900, deltaMode: 0 })).toBe(120);
        expect(wheelDeltaPx({ deltaY: -900, deltaMode: 0 })).toBe(-120);
    });

    it('converts line mode to pixels', () => {
        expect(wheelDeltaPx({ deltaY: 3, deltaMode: 1 })).toBe(48);
        expect(wheelDeltaPx({ deltaY: -20, deltaMode: 1 })).toBe(-120);
    });
});

describe('the edge rule', () => {
    const wide = sheetLimits({ min: 0.5, max: 4, crop: { x: 0, y: 0 } }, 400, 300);

    it('brings every edge of the content to the middle of the screen', () => {
        const zoomed = { zoom: 4, x: -600, y: -450 };

        expect(panCamera(zoomed, 1e5, 1e5, wide)).toEqual({ zoom: 4, x: 200, y: 150 });
        expect(panCamera(zoomed, -1e5, -1e5, wide)).toEqual({ zoom: 4, x: -1400, y: -1050 });
    });

    it('never slides a zoom in around a point of the content', () => {
        const at = { x: 390, y: 10 };

        const cam = zoomCamera(IDENTITY, 1.5, at, wide);

        expect(toScreen(cam, at)).toEqual(at);
    });

    it('centres a map only when a zoom out arrives at the furthest', () => {
        const panned = { zoom: 1, x: 150, y: 40 };

        const out = zoomCamera(panned, 0.25, { x: 0, y: 0 }, wide);

        expect(out).toEqual({ zoom: 0.5, x: 100, y: 75 });
        // nothing left to zoom: a pan made there stays
        expect(zoomCamera({ ...out, x: 180 }, 0.9, { x: 0, y: 0 }, wide)).toEqual({ ...out, x: 180 });
    });
});

describe('wheelSwipe', () => {
    const swipe = { deltaX: 100, deltaY: 4, deltaMode: 0, ctrlKey: false };

    it('takes a sideways wheel as a pan against it', () => {
        expect(wheelSwipe(swipe)).toEqual({ x: -100, y: -4 });
        expect(wheelSwipe({ ...swipe, deltaX: -3, deltaY: 0, deltaMode: 1 })).toEqual({ x: 48, y: -0 });
    });

    it('leaves a notch and a pinch to the zoom', () => {
        expect(wheelSwipe({ ...swipe, deltaX: 0, deltaY: 100 })).toBeNull();
        expect(wheelSwipe({ ...swipe, ctrlKey: true })).toBeNull();
    });
});
