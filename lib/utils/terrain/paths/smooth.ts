import { clamp } from '@/lib/utils/common/clamp';
import { catmullRom, type Pt } from '@/lib/utils/terrain/paths/spline';

function distToSegment(p: Pt, a: Pt, b: Pt): number {
    const dx = b[0] - a[0];

    const dy = b[1] - a[1];

    const len2 = dx * dx + dy * dy;

    const t = len2 === 0 ? 0 : clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2, 0, 1);

    return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

export function simplify(pts: readonly Pt[], epsilon: number): Pt[] {
    if (pts.length < 3) return pts.map((p) => [p[0], p[1]]);

    const keep = new Array<boolean>(pts.length).fill(false);

    keep[0] = true;
    keep[pts.length - 1] = true;

    const stack: [number, number][] = [[0, pts.length - 1]];

    while (stack.length) {
        const [lo, hi] = stack.pop() as [number, number];

        let worst = -1;

        let index = -1;

        for (let i = lo + 1; i < hi; i++) {
            const d = distToSegment(pts[i], pts[lo], pts[hi]);

            if (d > worst) {
                worst = d;
                index = i;
            }
        }

        if (index >= 0 && worst > epsilon) {
            keep[index] = true;
            stack.push([lo, index], [index, hi]);
        }
    }

    return pts.filter((_, i) => keep[i]).map((p) => [p[0], p[1]]);
}

function resample(line: readonly Pt[], spacing: number): Pt[] {
    const out: Pt[] = [[line[0][0], line[0][1]]];

    let carried = 0;

    for (let i = 1; i < line.length; i++) {
        let [ax, ay] = line[i - 1];

        const [bx, by] = line[i];

        let seg = Math.hypot(bx - ax, by - ay);

        while (carried + seg >= spacing && seg > 0) {
            const t = (spacing - carried) / seg;

            ax += (bx - ax) * t;
            ay += (by - ay) * t;
            out.push([ax, ay]);
            seg = Math.hypot(bx - ax, by - ay);
            carried = 0;
        }

        carried += seg;
    }

    const end = line[line.length - 1];

    const tail = out[out.length - 1];

    if (tail[0] !== end[0] || tail[1] !== end[1]) {
        if (out.length > 1 && Math.hypot(end[0] - tail[0], end[1] - tail[1]) < spacing * 0.5) out.pop();

        out.push([end[0], end[1]]);
    }

    return out;
}

/** Raw pointer trail -> a few control points -> an even, smooth polyline (endpoints preserved). */
export function smoothStroke(pts: readonly Pt[], width: number): Pt[] {
    if (pts.length < 2) return pts.map((p) => [p[0], p[1]]);

    const control = simplify(pts, 0.35 * width);

    const dense = catmullRom(control, 8);

    return resample(dense, Math.max(width, 1e-6));
}

export interface PathWidthRange {
    min: number;
    max: number;
    initial: number;
}

/** Relative to the map's long edge, never to the world scale. */
export function pathWidthRange(kind: 'river' | 'road', size: { w: number; h: number }): PathWidthRange {
    const long = Math.max(size.w, size.h, 1);

    return kind === 'river'
        ? { min: long / 1200, max: long / 120, initial: long / 450 }
        : { min: long / 1600, max: long / 250, initial: long / 800 };
}

/** Nearest path of `kind` within `max(path.w, 6)` units of `point`, as an index into `paths`; -1 if none. */
export function pathAt(
    paths: readonly { kind: string; pts: readonly Pt[]; w: number }[],
    point: { x: number; y: number },
    kind: 'river' | 'road'
): number {
    let best = -1;

    let bestDist = Infinity;

    paths.forEach((path, index) => {
        if (path.kind !== kind) return;

        const reach = Math.max(path.w, 6);

        for (let i = 1; i < path.pts.length; i++) {
            const d = distToSegment([point.x, point.y], path.pts[i - 1], path.pts[i]);

            if (d <= reach && d < bestDist) {
                bestDist = d;
                best = index;
            }
        }
    });

    return best;
}
