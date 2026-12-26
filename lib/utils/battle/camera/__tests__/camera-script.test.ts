import { describe, expect, it } from 'vitest';

import {
    centerOn,
    clampCamera,
    easeCamera,
    fitAllCamera,
    focusZoomOf,
    type Frame,
    inComfort,
    minimapViewport,
    panBy,
    zoomAround,
} from '@/lib/utils/battle/camera';
import { digestOf } from '@/lib/utils/canvas/__tests__/trace';
import type { Camera } from '@/lib/utils/common/geometry/camera';
import { mulberry32 } from '@/lib/utils/common/rng';

const FRAMES: Record<string, Frame> = {
    'taller than wide': {
        avail: { width: 400, height: 300 },
        content: { width: 200, height: 300 },
        bounds: { min: 1, max: 4 },
    },
    'big map of the DM': {
        avail: { width: 1184.5, height: 701 },
        content: { width: 1700.3, height: 1311.7 },
        bounds: { min: 0.61, max: 5.2 },
        focusZoom: 1.7,
        pad: 16,
        snapPx: 52,
    },
    'cover fit': {
        avail: { width: 1200, height: 600 },
        content: { width: 1200, height: 600 },
        bounds: { min: 1, max: 3 },
        inset: { width: 100, height: 20 },
        pad: 16,
    },
    'locked zoom': {
        avail: { width: 390, height: 640 },
        content: { width: 390, height: 377.7 },
        bounds: { min: 2.13, max: 2.13 },
        focusZoom: 2.13,
        pad: 0,
    },
};

/** A random walk of 400 moves: every camera, its minimap window and a frame of the flight to it. */
function walk(frame: Frame, seed: number) {
    const rnd = mulberry32(seed);

    const { avail, content } = frame;

    const spread = (size: number) => (rnd() - 0.5) * size;

    const moves: ((cam: Camera) => Camera)[] = [
        (cam) => zoomAround(cam, rnd() * 1.4 + 0.4, { x: rnd() * avail.width, y: rnd() * avail.height }, frame),
        (cam) => panBy(cam, spread(500), spread(500), frame),
        () => centerOn({ x: rnd() * content.width, y: rnd() * content.height }, rnd() * 6, frame),
        () => clampCamera({ zoom: rnd() * 7, x: spread(3000), y: spread(3000) }, frame),
    ];

    const log: unknown[] = [focusZoomOf(frame)];

    let cam = fitAllCamera(frame);

    for (let i = 0; i < 400; i++) {
        const from = cam;

        cam = moves[Math.floor(rnd() * moves.length)](cam);
        log.push([cam, minimapViewport(cam, frame), easeCamera(from, cam, rnd(), avail), inComfort(cam, { x: 90, y: 90 }, frame)]);
    }

    return { end: cam, log: digestOf(log) };
}

describe('battle camera: a long walk', () => {
    it.each(Object.keys(FRAMES))('%s', (name) => {
        expect(walk(FRAMES[name], name.length)).toMatchSnapshot();
    });
});
