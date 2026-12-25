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
    /** Where the user may take the camera. */
    hold(cam: Camera): Camera;
    /** Where it goes on its own and when a zoom out arrives at `min`: centred, without a gap. `hold` when absent. */
    rest?(cam: Camera): Camera;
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

/**
 * The edge rule of every map: the middle of the screen stays over the content (`[0, w] x [0, h]`), so each edge can be
 * brought there and a zoom in around a point of the content never slides.
 */
export function holdMiddle(cam: Camera, middle: Point, w: number, h: number): Camera {
    const seen = toContent(cam, middle);

    const kept = { x: clamp(seen.x, 0, w), y: clamp(seen.y, 0, h) };

    return kept.x === seen.x && kept.y === seen.y ? cam : showAt(kept, middle, cam.zoom);
}

/** Zooms by `factor`; the content under the screen point `at` stays there, as far as the limits let it. */
export function zoomCamera(
    cam: Camera,
    factor: number,
    at: Point,
    { min, max, hold, rest = hold }: CameraLimits
): Camera {
    const zoom = clamp(cam.zoom * factor, min, max);

    if (zoom === cam.zoom) return hold(cam);

    const next = showAt(toContent(cam, at), at, zoom);

    return zoom === min && factor < 1 ? rest(next) : hold(next);
}

export const panCamera = (
    cam: Camera,
    dx: number,
    dy: number,
    { hold }: Pick<CameraLimits, 'hold'>
): Camera => hold({ ...cam, x: cam.x + dx, y: cam.y + dy });

export const sameCamera = (a: Camera, b: Camera): boolean =>
    Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5 && a.zoom === b.zoom;

/**
 * One step of two fingers: `factor` zooms around their middle `at`, which moved by `dx`, `dy`. A pinch out that ends
 * at the resting camera of the furthest zoom stays there however the fingers drift.
 */
export function pinchCamera(
    cam: Camera,
    { factor, at, dx, dy }: { factor: number; at: Point; dx: number; dy: number },
    limits: CameraLimits
): Camera {
    const zoomed = zoomCamera(cam, factor, at, limits);

    const { min, rest } = limits;

    const resting = factor < 1 && zoomed.zoom === min && !!rest && (cam.zoom > min || sameCamera(cam, rest(cam)));

    return resting ? zoomed : panCamera(zoomed, dx, dy, limits);
}

/** `showAt` at rest. */
export const aimCamera = (
    p: Point,
    at: Point,
    zoom: number,
    { min, max, hold, rest = hold }: CameraLimits
): Camera => rest(showAt(p, at, clamp(zoom, min, max)));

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

/** Content that fills its `w` x `h` sheet at zoom 1 and rests without a gap; `crop` is how far it reaches past the sheet. */
export const sheetLimits = (
    { min, max, crop }: SheetBounds,
    w: number,
    h: number
): CameraLimits => ({
    min,
    max,
    hold: (cam) => holdMiddle(cam, { x: w / 2, y: h / 2 }, w, h),
    rest: ({ zoom, x, y }) => ({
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

/** The pan of a sideways wheel (trackpad swipe, Shift + wheel); null when the event is a zoom. */
export function wheelSwipe(e: {
    deltaX: number;
    deltaY: number;
    deltaMode: number;
    ctrlKey: boolean;
}): Point | null {
    if (e.ctrlKey || !(Math.abs(e.deltaX) > Math.abs(e.deltaY))) return null;

    const k = e.deltaMode === 1 ? WHEEL_LINE_PX : 1;

    return { x: -e.deltaX * k, y: -e.deltaY * k };
}
