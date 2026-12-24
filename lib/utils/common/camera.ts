import { clamp } from '@/lib/utils/common/clamp';

export interface Point {
    x: number;
    y: number;
}

/** The one model of pan and zoom: `screen = content * zoom + (x, y)`. */
export interface Camera extends Point {
    zoom: number;
}

/** What a screen allows; maps and editors differ only here. */
export interface CameraLimits {
    min: number;
    max: number;
    /** Moves a camera back to where the content may rest. */
    hold(cam: Camera): Camera;
}

export const ORIGIN: Point = { x: 0, y: 0 };

export const IDENTITY: Camera = { zoom: 1, ...ORIGIN };

export const toContent = (cam: Camera, at: Point): Point => ({
    x: (at.x - cam.x) / cam.zoom,
    y: (at.y - cam.y) / cam.zoom,
});

export const toScreen = (cam: Camera, p: Point): Point => ({
    x: p.x * cam.zoom + cam.x,
    y: p.y * cam.zoom + cam.y,
});

/** The camera that shows the content point `p` at the screen point `at`. */
export const showAt = (p: Point, at: Point, zoom: number): Camera => ({
    zoom,
    x: at.x - p.x * zoom,
    y: at.y - p.y * zoom,
});

/** Zooms by `factor`; the content under the screen point `at` stays there. */
export function zoomCamera(
    cam: Camera,
    factor: number,
    at: Point,
    { min, max, hold }: CameraLimits
): Camera {
    const zoom = clamp(cam.zoom * factor, min, max);

    return hold(
        zoom === cam.zoom ? cam : showAt(toContent(cam, at), at, zoom)
    );
}

export const panCamera = (
    cam: Camera,
    dx: number,
    dy: number,
    { hold }: Pick<CameraLimits, 'hold'>
): Camera => hold({ ...cam, x: cam.x + dx, y: cam.y + dy });

/** `showAt` as far as the limits let it. */
export const aimCamera = (
    p: Point,
    at: Point,
    zoom: number,
    { min, max, hold }: CameraLimits
): Camera => hold(showAt(p, at, clamp(zoom, min, max)));

export function clampOffset(
    o: number,
    zoom: number,
    size: number,
    crop?: number
): number {
    if (crop === undefined) return clamp(o, -(zoom - 1) * size, 0);

    const lower = (1 - zoom) * size - crop;

    return lower > crop ? (lower + crop) / 2 : clamp(o, lower, crop);
}

// Same model as `clampOffset` with a crop, expressed as avail/span/inset/pad (equal up to float rounding).
export function clampAxisOffset(
    offset: number,
    avail: number,
    span: number,
    inset = 0,
    pad = 0
): number {
    return span + 2 * pad <= avail - 2 * inset
        ? (avail - span) / 2
        : clamp(offset, avail - inset - span - pad, inset + pad);
}

export interface SheetBounds {
    min: number;
    max: number;
    crop?: Point;
}

/** Content that fills its `w` x `h` sheet at zoom 1 and never leaves a gap; `crop` is how far it reaches past the sheet. */
export const sheetLimits = (
    { min, max, crop }: SheetBounds,
    w: number,
    h: number
): CameraLimits => ({
    min,
    max,
    hold: ({ zoom, x, y }) => ({
        zoom,
        x: clampOffset(x, zoom, w, crop?.x),
        y: clampOffset(y, zoom, h, crop?.y),
    }),
});

const WHEEL_STEP = 1.1;

/** The zoom factor of one wheel event, however far it turned. */
export const wheelFactor = ({ deltaY }: { deltaY: number }): number =>
    deltaY < 0 ? WHEEL_STEP : 1 / WHEEL_STEP;

const WHEEL_LINE_PX = 16;

const WHEEL_MAX_PX = 120;

// Line-mode wheels (Firefox) report lines, not pixels; the cap keeps one notch from over-zooming.
export function wheelDeltaPx(e: { deltaY: number; deltaMode: number }) {
    return clamp(
        e.deltaY * (e.deltaMode === 1 ? WHEEL_LINE_PX : 1),
        -WHEEL_MAX_PX,
        WHEEL_MAX_PX
    );
}
