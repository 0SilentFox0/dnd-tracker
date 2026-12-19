import { clamp } from '@/lib/utils/common/clamp';
import type { Pt } from '@/types/terrain';

const TAU = Math.PI * 2;

export const area = (p: Pt[]): number => {
    let s = 0;

    for (let i = 0; i < p.length; i++) {
        const a = p[i];

        const b = p[(i + 1) % p.length];

        s += a[0] * b[1] - b[0] * a[1];
    }

    return s / 2;
};

export const orient = (p: Pt[]): Pt[] => (area(p) < 0 ? p.slice().reverse() : p);

export function centroid(p: Pt[]): Pt {
    let x = 0;

    let y = 0;

    for (const q of p) {
        x += q[0];
        y += q[1];
    }

    return [x / p.length, y / p.length];
}

export function clipHalf(poly: Pt[], nx: number, ny: number, c: number): Pt[] {
    const out: Pt[] = [];

    const n = poly.length;

    for (let i = 0; i < n; i++) {
        const a = poly[i];

        const b = poly[(i + 1) % n];

        const da = nx * a[0] + ny * a[1] - c;

        const db = nx * b[0] + ny * b[1] - c;

        if (da <= 0) out.push(a);

        if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
            const t = da / (da - db);

            out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
        }
    }

    return out;
}

export function insetConvex(poly: Pt[], d: number): Pt[] | null {
    poly = orient(poly);

    let out = poly;

    const n = poly.length;

    for (let i = 0; i < n && out.length >= 3; i++) {
        const a = poly[i];

        const b = poly[(i + 1) % n];

        const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;

        const ex = (b[0] - a[0]) / l;

        const ey = (b[1] - a[1]) / l;

        const nx = -ey;

        const ny = ex;

        out = clipHalf(out, -nx, -ny, -(nx * a[0] + ny * a[1]) - d);
    }

    return out.length >= 3 ? out : null;
}

export function pip(p: Pt[], x: number, y: number): boolean {
    let c = false;

    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
        const a = p[i];

        const b = p[j];

        if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
    }

    return c;
}

export function bbox(p: Pt[]): [number, number, number, number] {
    let x0 = 1e9;

    let y0 = 1e9;

    let x1 = -1e9;

    let y1 = -1e9;

    for (const q of p) {
        x0 = Math.min(x0, q[0]);
        y0 = Math.min(y0, q[1]);
        x1 = Math.max(x1, q[0]);
        y1 = Math.max(y1, q[1]);
    }

    return [x0, y0, x1, y1];
}

export function longestEdge(p: Pt[]): number {
    let b = 0;

    let bi = 0;

    for (let i = 0; i < p.length; i++) {
        const a = p[i];

        const c = p[(i + 1) % p.length];

        const l = Math.hypot(c[0] - a[0], c[1] - a[1]);

        if (l > b) {
            b = l;
            bi = i;
        }
    }

    return bi;
}

export interface RectLike {
    x: number;
    y: number;
    w: number;
    h: number;
    a: number;
}

export function rectCorners(b: RectLike, pad = 0): Pt[] {
    const ca = Math.cos(b.a);

    const sa = Math.sin(b.a);

    const hw = b.w / 2 + pad;

    const hh = b.h / 2 + pad;

    return (
        [
            [-hw, -hh],
            [hw, -hh],
            [hw, hh],
            [-hw, hh],
        ] as Pt[]
    ).map(([x, y]) => [b.x + x * ca - y * sa, b.y + x * sa + y * ca] as Pt);
}

export function distPoly(pts: Pt[], x: number, y: number): number {
    let best = 1e9;

    for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1];

        const b = pts[i];

        const dx = b[0] - a[0];

        const dy = b[1] - a[1];

        const l2 = dx * dx + dy * dy || 1;

        let t = ((x - a[0]) * dx + (y - a[1]) * dy) / l2;

        t = clamp(t, 0, 1);

        const d = Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t);

        if (d < best) best = d;
    }

    return best;
}

export function nearestIdx(pts: Pt[], x: number, y: number): number {
    let best = 1e9;

    let bi = 0;

    for (let i = 0; i < pts.length; i++) {
        const d = Math.hypot(pts[i][0] - x, pts[i][1] - y);

        if (d < best) {
            best = d;
            bi = i;
        }
    }

    return bi;
}

export function segInt(a: Pt, b: Pt, c: Pt, d: Pt): { x: number; y: number; t: number; u: number } | null {
    const r = [b[0] - a[0], b[1] - a[1]];

    const s = [d[0] - c[0], d[1] - c[1]];

    const den = r[0] * s[1] - r[1] * s[0];

    if (Math.abs(den) < 1e-9) return null;

    const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den;

    const u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;

    if (t < 0 || t > 1 || u < 0 || u > 1) return null;

    return { x: a[0] + r[0] * t, y: a[1] + r[1] * t, t, u };
}

export function catmull(pts: Pt[], step = 8): Pt[] {
    const out: Pt[] = [];

    const n = pts.length;

    for (let i = 0; i < n - 1; i++) {
        const p0 = pts[Math.max(0, i - 1)];

        const p1 = pts[i];

        const p2 = pts[i + 1];

        const p3 = pts[Math.min(n - 1, i + 2)];

        const L = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);

        const k = Math.max(2, Math.ceil(L / step));

        for (let j = 0; j < k; j++) {
            const t = j / k;

            const t2 = t * t;

            const t3 = t2 * t;

            out.push(
                [0, 1].map(
                    (d) =>
                        0.5 *
                        (2 * p1[d] +
                            (-p0[d] + p2[d]) * t +
                            (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 +
                            (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * t3)
                ) as Pt
            );
        }
    }

    out.push(pts[n - 1]);

    return out;
}

export function offsetLine(pts: Pt[], d: number): Pt[] {
    return pts.map((p, i) => {
        const a = pts[Math.max(0, i - 1)];

        const b = pts[Math.min(pts.length - 1, i + 1)];

        const dx = b[0] - a[0];

        const dy = b[1] - a[1];

        const l = Math.hypot(dx, dy) || 1;

        return [p[0] - (dy / l) * d, p[1] + (dx / l) * d] as Pt;
    });
}

export const oct = (x: number, y: number, r: number): Pt[] => {
    const p: Pt[] = [];

    for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + TAU / 16;

        p.push([x + Math.cos(a) * r * 1.082, y + Math.sin(a) * r * 1.082]);
    }

    return p;
};

export const closed = (p: Pt[]): Pt[] => p.concat([p[0]]);

export const polyD = (poly: Pt[], x: number, y: number): number =>
    pip(poly, x, y) ? 0 : distPoly(closed(poly), x, y);

export function satOverlap(P: Pt[], Q: Pt[]): boolean {
    for (const poly of [P, Q]) {
        for (let i = 0; i < poly.length; i++) {
            const a = poly[i];

            const b = poly[(i + 1) % poly.length];

            const nx = -(b[1] - a[1]);

            const ny = b[0] - a[0];

            let p0 = 1e9;

            let p1 = -1e9;

            let q0 = 1e9;

            let q1 = -1e9;

            for (const v of P) {
                const d = v[0] * nx + v[1] * ny;

                if (d < p0) p0 = d;

                if (d > p1) p1 = d;
            }

            for (const v of Q) {
                const d = v[0] * nx + v[1] * ny;

                if (d < q0) q0 = d;

                if (d > q1) q1 = d;
            }

            if (p1 <= q0 || q1 <= p0) return false;
        }
    }

    return true;
}

export function samples(poly: Pt[], step = 7): Pt[] {
    const out: Pt[] = [];

    const c = centroid(poly);

    out.push(c);

    for (let i = 0; i < poly.length; i++) {
        const a = poly[i];

        const b = poly[(i + 1) % poly.length];

        out.push(a, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2]);

        const L = Math.hypot(b[0] - a[0], b[1] - a[1]);

        const n = Math.floor(L / step);

        for (let k = 1; k <= n; k++) {
            out.push([a[0] + ((b[0] - a[0]) * k) / (n + 1), a[1] + ((b[1] - a[1]) * k) / (n + 1)]);
        }
    }

    return out;
}
