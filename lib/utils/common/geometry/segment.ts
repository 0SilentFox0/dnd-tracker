import { clamp } from '@/lib/utils/common/clamp';

/** Where on the segment a-b (0 = a, 1 = b) the point is nearest; 0 when the segment is a point. */
export function nearestOnSegment(x: number, y: number, ax: number, ay: number, bx: number, by: number): number {
    const dx = bx - ax;

    const dy = by - ay;

    return clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
}

export function distToSegment(x: number, y: number, ax: number, ay: number, bx: number, by: number): number {
    const t = nearestOnSegment(x, y, ax, ay, bx, by);

    return Math.hypot(x - (ax + t * (bx - ax)), y - (ay + t * (by - ay)));
}
