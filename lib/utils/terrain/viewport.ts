import { clamp } from '@/lib/utils/common/clamp';

/** zoom = backing px per scene unit, the same unit as TerrainView.zoom. */
export interface Viewport {
    x: number;
    y: number;
    zoom: number;
}

export interface Size {
    w: number;
    h: number;
}

export interface ZoomLimits {
    min: number;
    max: number;
}

interface Point {
    x: number;
    y: number;
}

export function fitViewport(scene: Size, canvas: Size, pad = 0.96): Viewport {
    const zoom = Math.min(canvas.w / scene.w, canvas.h / scene.h) * pad;

    return { zoom, x: scene.w / 2 - canvas.w / 2 / zoom, y: scene.h / 2 - canvas.h / 2 / zoom };
}

export const toScene = (v: Viewport, p: Point): Point => ({
    x: v.x + p.x / v.zoom,
    y: v.y + p.y / v.zoom,
});

export const toBacking = (v: Viewport, p: Point): Point => ({
    x: (p.x - v.x) * v.zoom,
    y: (p.y - v.y) * v.zoom,
});

export function zoomLimits(fit: Viewport, dpr: number): ZoomLimits {
    return { min: Math.min(fit.zoom, dpr) * 0.5, max: 4 * dpr };
}

export function zoomAt(v: Viewport, anchor: Point, factor: number, limits: ZoomLimits): Viewport {
    const zoom = clamp(v.zoom * factor, limits.min, limits.max);

    const s = toScene(v, anchor);

    return { zoom, x: s.x - anchor.x / zoom, y: s.y - anchor.y / zoom };
}

export function panBy(v: Viewport, dx: number, dy: number): Viewport {
    return { ...v, x: v.x - dx / v.zoom, y: v.y - dy / v.zoom };
}

export function clampViewport(v: Viewport, scene: Size, canvas: Size): Viewport {
    const c = toBacking(v, { x: scene.w / 2, y: scene.h / 2 });

    const dx = clamp(c.x, 0, canvas.w) - c.x;

    const dy = clamp(c.y, 0, canvas.h) - c.y;

    return panBy(v, dx, dy);
}
