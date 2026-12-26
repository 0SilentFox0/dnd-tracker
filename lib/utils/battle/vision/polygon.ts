import type { Point } from '@/lib/utils/battle/grid/obstacles/edge-keys';
import { clamp } from '@/lib/utils/common/clamp';

export interface Segment {
    a: Point;
    b: Point;
}

const EPS = 1e-4;

function rayHit(
    origin: Point,
    angle: number,
    seg: Segment
): number | null {
    const dx = Math.cos(angle);

    const dy = Math.sin(angle);

    const sx = seg.b.x - seg.a.x;

    const sy = seg.b.y - seg.a.y;

    const denom = dx * sy - dy * sx;

    if (Math.abs(denom) < 1e-12) return null;

    const t = ((seg.a.x - origin.x) * sy - (seg.a.y - origin.y) * sx) / denom;

    const u = ((seg.a.x - origin.x) * dy - (seg.a.y - origin.y) * dx) / denom;

    return t > 0 && u >= -EPS && u <= 1 + EPS ? t : null;
}

/**
 * Visibility polygon of `origin` clipped to `radius`; `walls` are opaque segments.
 * Angle sweep: three rays per segment endpoint, nearest hit per ray, sorted by angle.
 */
export function visibilityPolygon(
    origin: Point,
    walls: readonly Segment[],
    radius: number
): Point[] {
    const near = walls.filter((w) => {
        const cx = clamp(origin.x, Math.min(w.a.x, w.b.x), Math.max(w.a.x, w.b.x));

        const cy = clamp(origin.y, Math.min(w.a.y, w.b.y), Math.max(w.a.y, w.b.y));

        return Math.hypot(cx - origin.x, cy - origin.y) <= radius;
    });

    const bounds: Segment[] = [
        { a: { x: origin.x - radius, y: origin.y - radius }, b: { x: origin.x + radius, y: origin.y - radius } },
        { a: { x: origin.x + radius, y: origin.y - radius }, b: { x: origin.x + radius, y: origin.y + radius } },
        { a: { x: origin.x + radius, y: origin.y + radius }, b: { x: origin.x - radius, y: origin.y + radius } },
        { a: { x: origin.x - radius, y: origin.y + radius }, b: { x: origin.x - radius, y: origin.y - radius } },
    ];

    const all = [...near, ...bounds];

    const angles = new Set<number>();

    for (const { a, b } of all)
        for (const p of [a, b]) {
            const base = Math.atan2(p.y - origin.y, p.x - origin.x);

            angles.add(base - EPS);
            angles.add(base);
            angles.add(base + EPS);
        }

    return [...angles]
        .sort((p, q) => p - q)
        .map((angle) => {
            let best = Infinity;

            for (const seg of all) {
                const t = rayHit(origin, angle, seg);

                if (t !== null && t < best) best = t;
            }

            const d = Math.min(best, radius * 1.5);

            return { x: origin.x + Math.cos(angle) * d, y: origin.y + Math.sin(angle) * d };
        });
}
