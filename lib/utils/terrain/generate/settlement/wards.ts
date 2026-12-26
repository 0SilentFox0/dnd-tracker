import type { GenCtx } from '@/lib/utils/terrain/generate/settlement/context';
import { area, bbox, centroid, clipHalf, insetConvex, longestEdge, pip } from '@/lib/utils/terrain/settlement/geometry';
import type { Pt } from '@/types/maps/terrain';

export function splitLots(g: GenCtx, poly: Pt[], minA: number): Pt[][] {
    const { R, rr } = g;

    const out: Pt[][] = [];

    const rec = (p: Pt[], d: number) => {
        const a = Math.abs(area(p));

        if (a < minA * (1.15 + R() * 0.9) || d > 7) {
            out.push(p);

            return;
        }

        const ei = longestEdge(p);

        const A = p[ei];

        const B = p[(ei + 1) % p.length];

        const t = 0.38 + 0.24 * R();

        const m = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t];

        const ea = Math.atan2(B[1] - A[1], B[0] - A[0]) + rr(-0.28, 0.28);

        const nx = Math.cos(ea);

        const ny = Math.sin(ea);

        const c = nx * m[0] + ny * m[1];

        const gap = d === 0 ? 2.6 : d === 1 ? 2 : d === 2 ? 1.5 : 0;

        const p1 = clipHalf(p, nx, ny, c - gap);

        const p2 = clipHalf(p, -nx, -ny, -c - gap);

        let ok = 0;

        for (const q of [p1, p2]) {
            if (q.length >= 3 && Math.abs(area(q)) > minA * 0.5) {
                rec(q, d + 1);
                ok++;
            }
        }

        if (!ok) out.push(p);
    };

    rec(poly, 0);

    return out;
}

export function rectFromPoly(g: GenCtx, poly: Pt[]): { x: number; y: number; w: number; h: number; a: number } | null {
    const ei = longestEdge(poly);

    const A = poly[ei];

    const B = poly[(ei + 1) % poly.length];

    const ang = Math.atan2(B[1] - A[1], B[0] - A[0]);

    const ca = Math.cos(ang);

    const sa = Math.sin(ang);

    let u0 = 1e9;

    let u1 = -1e9;

    let v0 = 1e9;

    let v1 = -1e9;

    for (const q of poly) {
        const u = (q[0] - A[0]) * ca + (q[1] - A[1]) * sa;

        const v = -(q[0] - A[0]) * sa + (q[1] - A[1]) * ca;

        u0 = Math.min(u0, u);
        u1 = Math.max(u1, u);
        v0 = Math.min(v0, v);
        v1 = Math.max(v1, v);
    }

    const cc = centroid(poly);

    const cu = (cc[0] - A[0]) * ca + (cc[1] - A[1]) * sa;

    const cv = -(cc[0] - A[0]) * sa + (cc[1] - A[1]) * ca;

    let s = g.rr(1.1, 1.3);

    const w0 = 2 * Math.min(cu - u0, u1 - cu);

    const h0 = 2 * Math.min(cv - v0, v1 - cv);

    const x = A[0] + ca * cu - sa * cv;

    const y = A[1] + sa * cu + ca * cv;

    const corners = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
    ];

    for (let k = 0; k < 22; k++) {
        const w = w0 * s;

        const h = h0 * s;

        const ok = corners.every(([a, b]) => {
            const lu = (a * w) / 2;

            const lv = (b * h) / 2;

            return pip(poly, x + ca * lu - sa * lv, y + sa * lu + ca * lv);
        });

        if (ok) return h > w ? { x, y, w: h, h: w, a: ang + Math.PI / 2 } : { x, y, w, h, a: ang };

        s *= 0.94;
    }

    return null;
}

export function parkTrees(g: GenCtx, p: Pt[], n?: number): void {
    const { rr, R, M, pick } = g;

    const [x0, y0, x1, y1] = bbox(p);

    const cnt = n || Math.max(4, Math.floor(Math.abs(area(p)) / 330));

    let k = 0;

    let t = 0;

    const ip = insetConvex(p, 5) || p;

    while (k < cnt && t < cnt * 20) {
        t++;

        const x = rr(x0, x1);

        const y = rr(y0, y1);

        if (!pip(ip, x, y)) continue;

        if (M.trees.some((q) => Math.hypot(q.x - x, q.y - y) < 14)) continue;

        M.trees.push({ id: g.id(), x, y, r: rr(8, 12), sp: pick(['oak', 'oak', 'birch', 'poplar'] as const), j: R() });
        k++;
    }
}
