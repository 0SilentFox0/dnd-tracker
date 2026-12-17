import { clamp } from '@/lib/utils/common/clamp';
import type { Pt } from '@/lib/utils/terrain/paths/spline';

export interface Region {
    cx: number;
    cy: number;
    rx: number;
    ry: number;
}

export const inEllipse = (r: Region, x: number, y: number, k = 1) =>
    ((x - r.cx) / (r.rx * k)) ** 2 + ((y - r.cy) / (r.ry * k)) ** 2 <= 1;

export function ellipseRadius(r: Region, angle: number) {
    const c = Math.cos(angle) / r.rx;

    const s = Math.sin(angle) / r.ry;

    return 1 / Math.hypot(c, s);
}

export function distToPolyline(pts: readonly Pt[], x: number, y: number) {
    let best = Infinity;

    for (let i = 1; i < pts.length; i++) {
        const [ax, ay] = pts[i - 1];

        const dx = pts[i][0] - ax;

        const dy = pts[i][1] - ay;

        const l2 = dx * dx + dy * dy;

        const t = l2 === 0 ? 0 : clamp(((x - ax) * dx + (y - ay) * dy) / l2, 0, 1);

        best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
    }

    return best;
}

export function smoothNoise(rng: () => number, count = 64) {
    const table = Array.from({ length: count }, () => rng());

    return (t: number) => {
        const x = ((t % count) + count) % count;

        const i = Math.floor(x);

        const f = x - i;

        const s = f * f * (3 - 2 * f);

        return table[i] * (1 - s) + table[(i + 1) % count] * s;
    };
}
