import { INK_SIMPLIFY_EPS, STROKE_POINTS_MAX } from '@/lib/constants/show';
import { clamp } from '@/lib/utils/common/clamp';

export const round4 = (v: number) => Math.round(v * 1e4) / 1e4;

export function segDist(
    px: number,
    py: number,
    ax: number,
    ay: number,
    bx: number,
    by: number
): number {
    const dx = bx - ax;

    const dy = by - ay;

    const len2 = dx * dx + dy * dy;

    if (len2 === 0) return Math.hypot(px - ax, py - ay);

    const t = clamp(((px - ax) * dx + (py - ay) * dy) / len2, 0, 1);

    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function rdp(pts: number[], eps: number): number[] {
    const n = pts.length / 2;

    const keep = new Uint8Array(n);

    keep[0] = keep[n - 1] = 1;

    const stack: [number, number][] = [[0, n - 1]];

    for (let range = stack.pop(); range; range = stack.pop()) {
        const [a, b] = range;

        let far = -1;

        let dmax = eps;

        for (let i = a + 1; i < b; i++) {
            const d = segDist(
                pts[2 * i],
                pts[2 * i + 1],
                pts[2 * a],
                pts[2 * a + 1],
                pts[2 * b],
                pts[2 * b + 1]
            );

            if (d > dmax) {
                dmax = d;
                far = i;
            }
        }

        if (far !== -1) {
            keep[far] = 1;
            stack.push([a, far], [far, b]);
        }
    }

    return pts.filter((_, i) => keep[i >> 1] === 1);
}

export function simplifyStroke(
    pts: number[],
    eps = INK_SIMPLIFY_EPS,
    max = STROKE_POINTS_MAX
): number[] {
    if (pts.length <= 4) return pts.map(round4);

    let out = rdp(pts, eps);

    for (let e = eps * 2; out.length / 2 > max; e *= 2) out = rdp(pts, e);

    return out.map(round4);
}
