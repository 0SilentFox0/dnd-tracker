import { describe, expect, it } from 'vitest';

import { centreOf, fitCamera, sceneLimits, viewOf } from '../viewport';

import { panCamera, toContent, toScreen, zoomCamera } from '@/lib/utils/common/camera';

const scene = { w: 1000, h: 1000 };

const canvas = { w: 800, h: 600 };

describe('terrain camera', () => {
    it('fits a wide scene by width and centres it', () => {
        const cam = fitCamera({ w: 2000, h: 1000 }, { w: 1000, h: 1000 });

        expect(cam.zoom).toBeCloseTo(0.48);

        const c = toScreen(cam, { x: 1000, y: 500 });

        expect(c.x).toBeCloseTo(500);
        expect(c.y).toBeCloseTo(500);
    });

    it('fits a tall scene by height', () => {
        expect(fitCamera({ w: 1000, h: 2000 }, { w: 1000, h: 1000 }).zoom).toBeCloseTo(0.48);
    });

    it('derives zoom limits from fit and dpr', () => {
        const { min, max } = sceneLimits(scene, { w: 1000, h: 1000 }, 2);

        expect(min).toBeCloseTo(0.48);
        expect(max).toBe(8);
        expect(sceneLimits(scene, { w: 9000, h: 9000 }, 1).min).toBe(0.5);
    });

    it('zooms around the anchor keeping the scene point put', () => {
        const cam = fitCamera(scene, canvas);

        const anchor = { x: 300, y: 200 };

        const next = zoomCamera(cam, 2, anchor, sceneLimits(scene, canvas, 1));

        expect(next.zoom).toBeCloseTo(cam.zoom * 2);
        expect(toContent(next, anchor).x).toBeCloseTo(toContent(cam, anchor).x, 9);
        expect(toContent(next, anchor).y).toBeCloseTo(toContent(cam, anchor).y, 9);
    });

    it('pulls an off-canvas scene centre back to the canvas edge', () => {
        const cam = panCamera(fitCamera(scene, canvas), 9999, -9999, sceneLimits(scene, canvas, 1));

        const c = toScreen(cam, centreOf(scene));

        expect(c.x).toBeCloseTo(800);
        expect(c.y).toBeCloseTo(0);
    });

    it('leaves a camera with an on-canvas centre untouched', () => {
        const cam = fitCamera(scene, canvas);

        expect(sceneLimits(scene, canvas, 1).hold(cam)).toEqual(cam);
    });

    it('tells the renderer the scene point in the corner of the canvas', () => {
        const cam = fitCamera(scene, canvas);

        const view = viewOf(cam);

        expect(view.zoom).toBe(cam.zoom);
        expect(toScreen(cam, view).x).toBeCloseTo(0, 9);
        expect(toScreen(cam, view).y).toBeCloseTo(0, 9);
        expect(viewOf({ zoom: 2, x: 0, y: 0 })).toEqual({ zoom: 2, x: 0, y: 0 });
    });
});
