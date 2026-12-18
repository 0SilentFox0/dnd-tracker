import { describe, expect, it } from 'vitest';

import {
    clampViewport,
    fitViewport,
    panBy,
    toBacking,
    toScene,
    zoomAt,
    zoomLimits,
} from '../viewport';

const limits = { min: 0.1, max: 4 };

describe('viewport math', () => {
    it('fits a wide scene by width and centres it', () => {
        const v = fitViewport({ w: 2000, h: 1000 }, { w: 1000, h: 1000 });

        expect(v.zoom).toBeCloseTo(0.48);

        const c = toBacking(v, { x: 1000, y: 500 });

        expect(c.x).toBeCloseTo(500);
        expect(c.y).toBeCloseTo(500);
    });

    it('fits a tall scene by height', () => {
        expect(fitViewport({ w: 1000, h: 2000 }, { w: 1000, h: 1000 }).zoom).toBeCloseTo(0.48);
    });

    it('derives zoom limits from fit and dpr', () => {
        expect(zoomLimits({ x: 0, y: 0, zoom: 0.4 }, 2)).toEqual({ min: 0.2, max: 8 });
    });

    it('zooms around the anchor keeping the scene point put', () => {
        const v = { x: 10, y: 20, zoom: 0.5 };

        const anchor = { x: 300, y: 200 };

        const next = zoomAt(v, anchor, 2, limits);

        expect(next.zoom).toBeCloseTo(1);
        expect(toScene(next, anchor).x).toBeCloseTo(toScene(v, anchor).x, 9);
        expect(toScene(next, anchor).y).toBeCloseTo(toScene(v, anchor).y, 9);
    });

    it('clamps zoom to the limits', () => {
        const v = { x: 0, y: 0, zoom: 1 };

        expect(zoomAt(v, { x: 0, y: 0 }, 100, limits).zoom).toBe(4);
        expect(zoomAt(v, { x: 0, y: 0 }, 0.0001, limits).zoom).toBe(0.1);
    });

    it('pans by backing pixels', () => {
        const v = { x: 3, y: 4, zoom: 2 };

        const next = panBy(v, 10, -5);

        expect(toScene(next, { x: 10, y: -5 })).toEqual(toScene(v, { x: 0, y: 0 }));
    });

    it('pulls an off-canvas scene centre back to the canvas edge', () => {
        const scene = { w: 1000, h: 1000 };

        const canvas = { w: 800, h: 600 };

        const v = clampViewport({ x: -10000, y: 10000, zoom: 1 }, scene, canvas);

        const c = toBacking(v, { x: 500, y: 500 });

        expect(c.x).toBeCloseTo(800);
        expect(c.y).toBeCloseTo(0);
    });

    it('leaves a viewport with an on-canvas centre untouched', () => {
        const v = fitViewport({ w: 1000, h: 1000 }, { w: 800, h: 600 });

        expect(clampViewport(v, { w: 1000, h: 1000 }, { w: 800, h: 600 })).toEqual(v);
    });

    it('round-trips scene and backing coordinates', () => {
        const v = { x: 12, y: -7, zoom: 1.7 };

        const p = toScene(v, toBacking(v, { x: 33, y: 44 }));

        expect(p.x).toBeCloseTo(33);
        expect(p.y).toBeCloseTo(44);
    });
});
