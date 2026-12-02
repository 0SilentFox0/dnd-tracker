import { clamp } from '@/lib/utils/common/clamp';

export interface Viewport {
    zoom: number;
    x: number;
    y: number;
}

export interface ZoomBounds {
    min: number;
    max: number;
    crop?: { x: number; y: number };
}

export const INITIAL_VIEWPORT: Viewport = { zoom: 1, x: 0, y: 0 };

const clampZoom = (z: number, { min, max }: ZoomBounds): number =>
    clamp(z, min, max);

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

export function zoomAt(
    v: Viewport,
    zoom: number,
    px: number,
    py: number,
    w: number,
    h: number,
    bounds: ZoomBounds
): Viewport {
    const next = clampZoom(zoom, bounds);

    const cx = (px - v.x) / v.zoom;

    const cy = (py - v.y) / v.zoom;

    return {
        zoom: next,
        x: clampOffset(px - cx * next, next, w, bounds.crop?.x),
        y: clampOffset(py - cy * next, next, h, bounds.crop?.y),
    };
}

export function focusAt(
    v: Viewport,
    nx: number,
    ny: number,
    zoom: number,
    w: number,
    h: number,
    bounds: ZoomBounds
): Viewport {
    const next = clampZoom(Math.max(v.zoom, zoom), bounds);

    return {
        zoom: next,
        x: clampOffset(w / 2 - nx * w * next, next, w, bounds.crop?.x),
        y: clampOffset(h / 2 - ny * h * next, next, h, bounds.crop?.y),
    };
}
