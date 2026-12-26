interface View {
    x: number;
    y: number;
    zoom: number;
}

export const SHARP_DELAY_MS = 150;

const SHARP_FACTOR = 1.25;

export const needsSharp = (view: View, k: number, contentRes: number): boolean => view.zoom * k > contentRes * SHARP_FACTOR;

/** Visible part of the settlement in su, clipped to `bounds`. */
export function visibleRectSu(
    view: View,
    out: { w: number; h: number },
    k: number,
    bounds: { w: number; h: number }
): { x: number; y: number; w: number; h: number } {
    const x0 = Math.max(0, view.x / k);

    const y0 = Math.max(0, view.y / k);

    const x1 = Math.min(bounds.w, (view.x + out.w / view.zoom) / k);

    const y1 = Math.min(bounds.h, (view.y + out.h / view.zoom) / k);

    return { x: x0, y: y0, w: Math.max(0, x1 - x0), h: Math.max(0, y1 - y0) };
}
