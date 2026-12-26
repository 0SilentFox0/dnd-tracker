import type { PositionedGraph } from './layout';

import { type Camera, panCamera, type Point, toContent, zoomCamera } from '@/lib/utils/common/geometry/camera';

/** The element the box is shown in, in screen px. */
export interface Frame {
    w: number;
    h: number;
}

export interface Box {
    x: number;
    y: number;
    w: number;
    h: number;
}

const PAD = 50;

const MIN_W = 120;

const MAX_W = 20000;

const MAX_FIT_W = 2400;

const MIN_FIT_W = 900;

export const FALLBACK_ASPECT = 4 / 3;

export const WHEEL_K = 0.0015;

export function fitBox(graph: PositionedGraph, aspect: number): Box {
    const { bounds } = graph;

    const w0 = bounds.w + PAD * 2;

    const h0 = bounds.h + PAD * 2;

    const full = Math.max(w0, h0 * aspect, MIN_FIT_W);

    if (full <= MAX_FIT_W)
        return {
            x: bounds.minX + bounds.w / 2 - full / 2,
            y: bounds.minY + bounds.h / 2 - full / aspect / 2,
            w: full,
            h: full / aspect,
        };

    const weight = graph.nodes.reduce((s, n) => s + 1 + n.degree, 0);

    const cx =
        graph.nodes.reduce((s, n) => s + n.x * (1 + n.degree), 0) / weight;

    const cy =
        graph.nodes.reduce((s, n) => s + n.y * (1 + n.degree), 0) / weight;

    return {
        x: cx - MAX_FIT_W / 2,
        y: cy - MAX_FIT_W / aspect / 2,
        w: MAX_FIT_W,
        h: MAX_FIT_W / aspect,
    };
}

const middle = ({ w, h }: Frame): Point => ({ x: w / 2, y: h / 2 });

/** The camera of an SVG `viewBox` with the default `preserveAspectRatio`: it fits the frame and is centred. */
export function cameraOf(box: Box, frame: Frame): Camera {
    const zoom = Math.min(frame.w / box.w, frame.h / box.h);

    return { zoom, x: frame.w / 2 - (box.x + box.w / 2) * zoom, y: frame.h / 2 - (box.y + box.h / 2) * zoom };
}

/** The box that shows what `next` shows, having been `box` under `prev`. */
function boxOf(next: Camera, box: Box, prev: Camera, frame: Frame): Box {
    const k = prev.zoom / next.zoom;

    const w = box.w * k;

    const h = box.h * k;

    const centre = toContent(next, middle(frame));

    return { x: centre.x - w / 2, y: centre.y - h / 2, w, h };
}

/** `factor` multiplies the width of the box; what is under the screen point `at` stays there. */
export function zoomBox(box: Box, factor: number, frame: Frame, at: Point = middle(frame)): Box {
    const cam = cameraOf(box, frame);

    const next = zoomCamera(cam, 1 / factor, at, {
        min: (cam.zoom * box.w) / MAX_W,
        max: (cam.zoom * box.w) / MIN_W,
        hold: (held) => held,
    });

    return boxOf(next, box, cam, frame);
}

export function panBox(box: Box, dx: number, dy: number, frame: Frame): Box {
    const cam = cameraOf(box, frame);

    return boxOf(panCamera(cam, dx, dy, { hold: (held) => held }), box, cam, frame);
}
