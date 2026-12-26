import { type MapView, MIN_TAP_CELL_PX } from '@/lib/utils/battle/grid/map/fit';
import { clamp } from '@/lib/utils/common/clamp';
import {
    aimCamera,
    type Camera,
    type CameraLimits,
    clampAxisOffset,
    holdMiddle,
    panCamera,
    pinchCamera,
    type Point,
    sameCamera,
    showAt,
    toContent,
    toScreen,
    zoomCamera,
} from '@/lib/utils/common/geometry/camera';

export interface Size {
    width: number;
    height: number;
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

/** Where the user may take the camera: the edge rule of every map. */
export function holdCamera(cam: Camera, frame: Frame): Camera {
    const zoom = clamp(cam.zoom, frame.bounds.min, frame.bounds.max);

    return holdMiddle(
        zoom === cam.zoom ? cam : { ...cam, zoom },
        centreOf(frame.avail),
        frame.content.width,
        frame.content.height
    );
}

/** Where the camera rests when it moves on its own: a map that fits is centred, a larger one leaves no gap. */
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

const limitsOf = (frame: Frame): CameraLimits => ({
    ...frame.bounds,
    hold: (cam) => holdCamera(cam, frame),
    rest: (cam) => clampCamera(cam, frame),
});

const centreOf = ({ width, height }: Size): Point => ({
    x: width / 2,
    y: height / 2,
});

export function fitAllCamera(frame: Frame): Camera {
    return clampCamera(
        showAt(centreOf(frame.content), centreOf(frame.avail), 1),
        frame
    );
}

export function centerOn(p: Point, zoom: number, frame: Frame): Camera {
    return snapCamera(
        aimCamera(p, centreOf(frame.avail), zoom, limitsOf(frame)),
        frame
    );
}

export interface CameraHome {
    self: { point: Point } | null;
    target: { point: Point } | null;
    overview?: { point: Point } | null;
    calm?: boolean;
}

/** Where the camera starts and returns to; `zoom` is the least zoom for a token */
export function homeCamera(home: CameraHome, frame: Frame, zoom = 0): Camera {
    const token = home.calm ? null : (home.self ?? home.target);

    if (token)
        return centerOn(token.point, Math.max(zoom, focusZoomOf(frame)), frame);

    return home.overview
        ? centerOn(home.overview.point, 1, frame)
        : fitAllCamera(frame);
}

export const atRest = (cam: Camera, frame: Frame): boolean =>
    sameCamera(cam, clampCamera(cam, frame));

/** The camera of a resized frame: the content point in the middle stays there */
export function keepCentre(cam: Camera, from: Frame, to: Frame): Camera {
    const middle = toContent(cam, centreOf(from.avail));

    const next = showAt(middle, centreOf(to.avail), cam.zoom);

    return atRest(cam, from)
        ? snapCamera(clampCamera(next, to), to)
        : holdCamera(next, to);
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

export const zoomAround = (
    cam: Camera,
    factor: number,
    screen: Point,
    frame: Frame
): Camera => zoomCamera(cam, factor, screen, limitsOf(frame));

export const pinchBy = (
    cam: Camera,
    step: Parameters<typeof pinchCamera>[1],
    frame: Frame
): Camera => pinchCamera(cam, step, limitsOf(frame));

export const panBy = (
    cam: Camera,
    dx: number,
    dy: number,
    frame: Frame
): Camera => panCamera(cam, dx, dy, limitsOf(frame));

export function easeCamera(
    from: Camera,
    to: Camera,
    t: number,
    avail: Size
): Camera {
    const e = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;

    const centre = centreOf(avail);

    const a = toContent(from, centre);

    const b = toContent(to, centre);

    return showAt(
        { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e },
        centre,
        from.zoom * (to.zoom / from.zoom) ** e
    );
}

export function inComfort(
    cam: Camera,
    p: Point,
    frame: Frame,
    margin = 0.2
): boolean {
    const { x: sx, y: sy } = toScreen(cam, p);

    const { avail, inset } = frame;

    const within = (at: number, size: number, cropped = 0) => {
        const gap = cropped + (size - 2 * cropped) * margin;

        return at >= gap && at <= size - gap;
    };

    return (
        within(sx, avail.width, inset?.width) &&
        within(sy, avail.height, inset?.height)
    );
}
