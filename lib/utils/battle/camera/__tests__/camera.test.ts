import { describe, expect, it } from 'vitest';

import {
    cameraBounds,
    centerOn,
    clampCamera,
    containZoom,
    easeCamera,
    fitAllCamera,
    focusCellPx,
    focusZoomOf,
    type Frame,
    homeCamera,
    inComfort,
    keepCentre,
    lockedZoom,
    needsCamera,
    panBy,
    tapZoom,
    zoomAround,
} from '../camera';

const frame: Frame = {
    avail: { width: 400, height: 300 },
    content: { width: 200, height: 300 },
    bounds: { min: 1, max: 4 },
};

describe('межі й zoom', () => {
    it('cameraBounds і tapZoom', () => {
        expect(cameraBounds(15)).toEqual({ min: 1, max: 6 });
        expect(cameraBounds(100).max).toBe(1);
        expect(tapZoom(15)).toBe(2);
        expect(tapZoom(100)).toBe(1);
    });

    it('focusCellPx scales with the screen, never below the tap size', () => {
        expect(focusCellPx({ width: 2000, height: 1000 })).toBe(100);
        expect(focusCellPx({ width: 1200, height: 800 })).toBe(60);
        expect(focusCellPx({ width: 390, height: 500 })).toBe(30);
    });

    it('focusZoomOf prefers the explicit focus zoom', () => {
        expect(focusZoomOf({ ...frame, focusZoom: 2.5 })).toBe(2.5);
        expect(focusZoomOf(frame)).toBeCloseTo(4 / 3);
        expect(cameraBounds(15, 100).max).toBeCloseTo(200 / 15);
    });

    it('needsCamera за grow', () => {
        const v = { width: 1, height: 1, rotated: false };

        expect(needsCamera({ ...v, grow: 1 })).toBe(false);
        expect(needsCamera({ ...v, grow: 1.5 })).toBe(true);
    });
});

describe('clampCamera', () => {
    it('центрує по вузькій осі', () => {
        expect(fitAllCamera(frame)).toEqual({ zoom: 1, x: 100, y: 0 });
    });

    it('затискає біля всіх країв', () => {
        const z = { zoom: 2, x: 0, y: 0 };

        expect(clampCamera({ ...z, x: 50, y: 50 }, frame)).toEqual({
            zoom: 2,
            x: 0,
            y: 0,
        });
        expect(clampCamera({ ...z, x: -999, y: -999 }, frame)).toEqual({
            zoom: 2,
            x: 0,
            y: -300,
        });

        const wide: Frame = { ...frame, content: { width: 600, height: 400 } };

        expect(clampCamera({ zoom: 1, x: 10, y: 10 }, wide)).toEqual({
            zoom: 1,
            x: 0,
            y: 0,
        });
        expect(clampCamera({ zoom: 1, x: -999, y: -999 }, wide)).toEqual({
            zoom: 1,
            x: -200,
            y: -100,
        });
    });

    it('zoom поза межами затискається', () => {
        expect(clampCamera({ zoom: 10, x: 0, y: 0 }, frame).zoom).toBe(4);
        expect(clampCamera({ zoom: 0.2, x: 0, y: 0 }, frame).zoom).toBe(1);
    });
});

describe('centerOn', () => {
    it('центр карти опиняється рівно в центрі екрана', () => {
        const cam = centerOn({ x: 100, y: 150 }, 2, frame);

        expect(100 * cam.zoom + cam.x).toBeCloseTo(200, 9);
        expect(150 * cam.zoom + cam.y).toBeCloseTo(150, 9);
    });

    it('точка біля краю затискається', () => {
        expect(centerOn({ x: 0, y: 0 }, 2, frame)).toEqual({
            zoom: 2,
            x: 0,
            y: 0,
        });
    });
});

describe('zoomAround', () => {
    const cam = { zoom: 2, x: -50, y: -100 };

    it('точка під курсором лишається на місці', () => {
        const s = { x: 120, y: 90 };

        const next = zoomAround(cam, 1.5, s, frame);

        expect((s.x - cam.x) / cam.zoom).toBeCloseTo(
            (s.x - next.x) / next.zoom,
            9
        );
        expect((s.y - cam.y) / cam.zoom).toBeCloseTo(
            (s.y - next.y) / next.zoom,
            9
        );
    });

    it('на межі zoom не рухає камеру', () => {
        const max = { zoom: 4, x: -300, y: -500 };

        expect(zoomAround(max, 2, { x: 10, y: 10 }, frame)).toEqual(max);
    });
});

describe('panBy', () => {
    const big: Frame = { ...frame, content: { width: 600, height: 400 } };

    it('зсуває і затискає', () => {
        expect(panBy({ zoom: 1, x: -10, y: -10 }, -5, -5, big)).toEqual({
            zoom: 1,
            x: -15,
            y: -15,
        });
        expect(panBy({ zoom: 1, x: -10, y: -10 }, 999, 999, big)).toEqual({
            zoom: 1,
            x: 200,
            y: 150,
        });
    });
});

describe('easeCamera', () => {
    const from = { zoom: 1, x: 0, y: 0 };

    const to = { zoom: 3, x: -400, y: -250 };

    it('t=0 → from, t=1 → to', () => {
        const a = easeCamera(from, to, 0, frame.avail);

        const b = easeCamera(from, to, 1, frame.avail);

        expect(a.zoom).toBeCloseTo(from.zoom, 9);
        expect(a.x).toBeCloseTo(from.x, 9);
        expect(a.y).toBeCloseTo(from.y, 9);
        expect(b.zoom).toBeCloseTo(to.zoom, 9);
        expect(b.x).toBeCloseTo(to.x, 9);
        expect(b.y).toBeCloseTo(to.y, 9);
    });

    it('zoom монотонний', () => {
        let prev = 0;

        for (let i = 0; i <= 10; i++) {
            const z = easeCamera(from, to, i / 10, frame.avail).zoom;

            expect(z).toBeGreaterThanOrEqual(prev);
            prev = z;
        }
    });
});

describe('inComfort', () => {
    const cam = { zoom: 1, x: 0, y: 0 };

    it('межа margin включно', () => {
        expect(inComfort(cam, { x: 80, y: 60 }, frame, 0.2)).toBe(true);
        expect(inComfort(cam, { x: 79, y: 150 }, frame, 0.2)).toBe(false);
        expect(inComfort(cam, { x: 320, y: 240 }, frame, 0.2)).toBe(true);
        expect(inComfort(cam, { x: 321, y: 150 }, frame, 0.2)).toBe(false);

        const cropped = { ...frame, inset: { width: 100, height: 0 } };

        expect(inComfort(cam, { x: 139, y: 150 }, cropped, 0.2)).toBe(false);
        expect(inComfort(cam, { x: 140, y: 150 }, cropped, 0.2)).toBe(true);
        expect(inComfort(cam, { x: 261, y: 150 }, cropped, 0.2)).toBe(false);
    });
});

describe('clampCamera with inset (cover fit)', () => {
    const cover: Frame = {
        avail: { width: 1200, height: 600 },
        content: { width: 1200, height: 600 },
        bounds: { min: 1, max: 3 },
        inset: { width: 100, height: 0 },
    };

    it('lets pan reach the cropped edges at zoom 1', () => {
        expect(clampCamera({ zoom: 1, x: 500, y: 0 }, cover).x).toBe(100);

        expect(clampCamera({ zoom: 1, x: -500, y: 0 }, cover).x).toBe(-100);
    });
});

describe('corners of the map at the largest zoom', () => {
    const big: Frame = { ...frame, content: { width: 800, height: 600 } };

    it.each([
        [0, 0],
        [800, 0],
        [0, 600],
        [800, 600],
    ])('a drag brings the corner %d:%d to the middle of the screen', (x, y) => {
        const near = zoomAround(fitAllCamera(big), 100, { x: 200, y: 150 }, big);

        const cam = panBy(near, x ? -1e6 : 1e6, y ? -1e6 : 1e6, big);

        expect(cam.zoom).toBe(big.bounds.max);
        expect(cam.x + x * cam.zoom).toBeCloseTo(big.avail.width / 2);
        expect(cam.y + y * cam.zoom).toBeCloseTo(big.avail.height / 2);
    });
});

describe('clampCamera with horizontal pad', () => {
    const base = {
        avail: { width: 1000, height: 600 },
        bounds: { min: 1, max: 3 },
        pad: 16,
    };

    it('centres content that fits inside the padded width', () => {
        const frame: Frame = {
            ...base,
            content: { width: 968, height: 600 },
        };

        expect(clampCamera({ zoom: 1, x: -300, y: 0 }, frame).x).toBe(16);
    });

    it('keeps a pad gap at both edges when zoomed in', () => {
        const frame: Frame = {
            ...base,
            content: { width: 968, height: 600 },
        };

        expect(clampCamera({ zoom: 2, x: 500, y: 0 }, frame).x).toBe(16);
        expect(clampCamera({ zoom: 2, x: -5000, y: 0 }, frame).x).toBe(
            1000 - 1936 - 16
        );
    });

    it('adds the pad on top of the cover inset', () => {
        const frame: Frame = {
            ...base,
            content: { width: 1200, height: 600 },
            avail: { width: 1232, height: 600 },
            inset: { width: 100, height: 0 },
        };

        expect(clampCamera({ zoom: 1, x: 500, y: 0 }, frame).x).toBe(116);
        expect(clampCamera({ zoom: 1, x: -500, y: 0 }, frame).x).toBe(
            1232 - 100 - 1200 - 16
        );
    });
});

describe('containZoom / lockedZoom', () => {
    it('fits cover content inside the window and never returns 1 or more for it', () => {
        expect(
            containZoom(
                { width: 900, height: 700 },
                { width: 1200, height: 1200 }
            )
        ).toBeCloseTo(0.583, 3);
        expect(
            containZoom({ width: 900, height: 700 }, { width: 300, height: 300 })
        ).toBeGreaterThan(1);
    });

    it('locks zoom so the short side shows the given number of cells', () => {
        expect(lockedZoom({ width: 900, height: 700 }, 20, 20)).toBeCloseTo(
            1.75,
            5
        );
    });
});

describe('homeCamera / keepCentre', () => {
    const frame: Frame = {
        avail: { width: 400, height: 300 },
        content: { width: 400, height: 300 },
        bounds: { min: 1, max: 4 },
        focusZoom: 2,
    };

    const at = (x: number, y: number) => ({ point: { x, y } });

    it('looks at the hero before the turn, at least at the focus zoom', () => {
        const home = { self: at(150, 150), target: at(300, 200) };

        expect(homeCamera(home, frame)).toEqual(
            centerOn({ x: 150, y: 150 }, 2, frame)
        );
        expect(homeCamera(home, frame, 3).zoom).toBe(3);
        expect(homeCamera({ ...home, self: null }, frame)).toEqual(
            centerOn({ x: 300, y: 200 }, 2, frame)
        );
    });

    it('a calm camera shows the overview, without one the whole content', () => {
        const home = { self: at(150, 150), target: null, calm: true };

        expect(homeCamera(home, frame)).toEqual(fitAllCamera(frame));
        expect(
            homeCamera({ ...home, overview: at(200, 100) }, frame)
        ).toEqual(centerOn({ x: 200, y: 100 }, 1, frame));
    });

    it('a resized frame keeps the content point in the middle', () => {
        const to = { ...frame, avail: { width: 300, height: 200 } };

        const cam = keepCentre(
            centerOn({ x: 200, y: 150 }, 2, frame),
            frame,
            to
        );

        expect((150 - cam.x) / cam.zoom).toBeCloseTo(200);
        expect((100 - cam.y) / cam.zoom).toBeCloseTo(150);
    });
});

describe('gestures: the middle of the screen stays over the map', () => {
    const narrow: Frame = {
        avail: { width: 1000, height: 500 },
        content: { width: 100, height: 400 },
        bounds: { min: 1, max: 8 },
        pad: 16,
    };

    const overview = fitAllCamera(narrow);

    const at = { x: 530, y: 100 };

    const seen = (c: { zoom: number; x: number; y: number }) => ({ x: (at.x - c.x) / c.zoom, y: (at.y - c.y) / c.zoom });

    it('zooms into the point under the cursor while the map is narrower than the screen', () => {
        const next = zoomAround(overview, 1.5, at, narrow);

        expect(seen(next).x).toBeCloseTo(seen(overview).x, 9);
        expect(seen(next).y).toBeCloseTo(seen(overview).y, 9);
    });

    it('brings every edge to the middle at any zoom', () => {
        const zoomed = { zoom: 8, x: 100, y: -1000 };

        expect(panBy(zoomed, 1e5, 1e5, narrow)).toEqual({ zoom: 8, x: 500, y: 250 });
        expect(panBy(zoomed, -1e5, -1e5, narrow)).toEqual({ zoom: 8, x: -300, y: -2950 });
        expect(panBy(overview, 40, 0, narrow).x).toBe(overview.x + 40);
    });

    it('centres the map again when the zoom out arrives at the whole map', () => {
        const off = panBy(zoomAround(overview, 2, at, narrow), 300, 0, narrow);

        expect(zoomAround(off, 0.1, at, narrow)).toEqual(overview);
    });

    it('keeps the view of the user on a resize, and a resting camera at rest', () => {
        const to = { ...narrow, avail: { width: 600, height: 500 } };

        const moved = { zoom: 8, x: 500, y: -1000 };

        const kept = keepCentre(moved, narrow, to);

        expect((300 - kept.x) / kept.zoom).toBeCloseTo((500 - moved.x) / moved.zoom);
        expect(keepCentre(overview, narrow, to)).toEqual(fitAllCamera(to));
    });
});
