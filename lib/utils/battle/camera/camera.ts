import { type MapView, MIN_TAP_CELL_PX } from '@/lib/utils/battle/grid/map-fit';
import { clamp } from '@/lib/utils/common/clamp';
import { clampAxisOffset } from '@/lib/utils/common/viewport-math';

export interface Size {
    width: number;
    height: number;
}

export interface Camera {
    zoom: number;
    x: number;
    y: number;
}

export interface Frame {
    avail: Size;
    content: Size;
    bounds: { min: number; max: number };
    focusZoom?: number;
    /** per-side part of `avail` cropped off-screen (cover fit); pan can reach it */
    inset?: Size;
    /** horizontal gap the pan keeps between the content edge and the visible edge */
    pad?: number;
    /** a focus landing within this many px of the top/bottom edge snaps to it, so the first/last row is never half-cut */
    snapPx?: number;
}

export const CAMERA_MAX_CELL_PX = 3 * MIN_TAP_CELL_PX;

const FOCUS_VISIBLE_CELLS = 20;

export function focusCellPx(avail: Size, minPx = MIN_TAP_CELL_PX): number {
    return Math.max(
        minPx,
        Math.max(avail.width, avail.height) / FOCUS_VISIBLE_CELLS
    );
}

export function cameraBounds(
    fitCellPx: number,
    focusPx = 0
): { min: 1; max: number } {
    return {
        min: 1,
        max: Math.max(
            1,
            Math.max(CAMERA_MAX_CELL_PX, focusPx * 2) /
                Math.max(fitCellPx, 1e-6)
        ),
    };
}

export function containZoom(avail: Size, content: Size, pad = 0): number {
    return Math.min(
        (avail.width - 2 * pad) / Math.max(content.width, 1e-6),
        avail.height / Math.max(content.height, 1e-6)
    );
}

export function lockedZoom(
    avail: Size,
    fitCellPx: number,
    cells: number
): number {
    return (
        Math.min(avail.width, avail.height) /
        cells /
        Math.max(fitCellPx, 1e-6)
    );
}

export function focusZoomOf(frame: Frame): number {
    const floor = frame.bounds.min < 1 ? frame.bounds.min : 1;

    return Math.max(floor, frame.focusZoom ?? frame.bounds.max / 3);
}

export function tapZoom(fitCellPx: number): number {
    return Math.max(1, MIN_TAP_CELL_PX / Math.max(fitCellPx, 1e-6));
}

export function needsCamera(view: MapView): boolean {
    return view.grow > 1;
}

export function clampCamera(cam: Camera, frame: Frame): Camera {
    const zoom = clamp(cam.zoom, frame.bounds.min, frame.bounds.max);

    return {
        zoom,
        x: clampAxisOffset(
            cam.x,
            frame.avail.width,
            frame.content.width * zoom,
            frame.inset?.width,
            frame.pad
        ),
        y: clampAxisOffset(
            cam.y,
            frame.avail.height,
            frame.content.height * zoom,
            frame.inset?.height
        ),
    };
}

export function fitAllCamera(frame: Frame): Camera {
    return clampCamera(
        {
            zoom: 1,
            x: (frame.avail.width - frame.content.width) / 2,
            y: (frame.avail.height - frame.content.height) / 2,
        },
        frame
    );
}

export function centerOn(
    p: { x: number; y: number },
    zoom: number,
    frame: Frame
): Camera {
    const z = clamp(zoom, frame.bounds.min, frame.bounds.max);

    const cam = clampCamera(
        {
            zoom: z,
            x: frame.avail.width / 2 - p.x * z,
            y: frame.avail.height / 2 - p.y * z,
        },
        frame
    );

    return snapCamera(cam, frame);
}

export function snapCamera(cam: Camera, frame: Frame): Camera {
    return { ...cam, y: snapEdge(cam.y, frame, cam.zoom) };
}

function snapEdge(y: number, frame: Frame, zoom: number): number {
    const snap = frame.snapPx ?? 0;

    const span = frame.content.height * zoom;

    if (!snap || span <= frame.avail.height) return y;

    const bottom = frame.avail.height - span;

    if (y < 0 && y > -snap) return 0;

    return y < bottom + snap && y > bottom ? bottom : y;
}

export function zoomAround(
    cam: Camera,
    factor: number,
    screen: { x: number; y: number },
    frame: Frame
): Camera {
    const zoom = clamp(cam.zoom * factor, frame.bounds.min, frame.bounds.max);

    if (zoom === cam.zoom) return clampCamera(cam, frame);

    const lx = (screen.x - cam.x) / cam.zoom;

    const ly = (screen.y - cam.y) / cam.zoom;

    return clampCamera(
        { zoom, x: screen.x - lx * zoom, y: screen.y - ly * zoom },
        frame
    );
}

export function panBy(
    cam: Camera,
    dx: number,
    dy: number,
    frame: Frame
): Camera {
    return clampCamera({ ...cam, x: cam.x + dx, y: cam.y + dy }, frame);
}

export function easeCamera(
    from: Camera,
    to: Camera,
    t: number,
    avail: Size
): Camera {
    const e = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;

    const zoom = from.zoom * (to.zoom / from.zoom) ** e;

    const axis = (a: number, b: number, size: number) => {
        const ca = (size / 2 - a) / from.zoom;

        const cb = (size / 2 - b) / to.zoom;

        return size / 2 - (ca + (cb - ca) * e) * zoom;
    };

    return {
        zoom,
        x: axis(from.x, to.x, avail.width),
        y: axis(from.y, to.y, avail.height),
    };
}

export function inComfort(
    cam: Camera,
    p: { x: number; y: number },
    frame: Frame,
    margin = 0.2
): boolean {
    const sx = p.x * cam.zoom + cam.x;

    const sy = p.y * cam.zoom + cam.y;

    const { width, height } = frame.avail;

    return (
        sx >= width * margin &&
        sx <= width * (1 - margin) &&
        sy >= height * margin &&
        sy <= height * (1 - margin)
    );
}
