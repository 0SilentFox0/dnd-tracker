import { nearestOnSegment } from '@/lib/utils/common/geometry/segment';
import type { PaintedShore } from '@/lib/utils/terrain/settlement/edit/painted-shore';
import { bbox, closed, distPoly, pip } from '@/lib/utils/terrain/settlement/geometry';
import { type CoastFns, coastFns } from '@/lib/utils/terrain/settlement/scene';
import type { Pt, Settlement, SettlementCoast,SRoad } from '@/types/maps/terrain';

const coastCache = new WeakMap<SettlementCoast, CoastFns | null>();

function coastOf(s: Settlement): CoastFns | null {
    if (!s.coast) return null;

    let f = coastCache.get(s.coast);

    if (f === undefined) {
        f = coastFns(s);
        coastCache.set(s.coast, f);
    }

    return f;
}

const bbCache = new WeakMap<object, [number, number, number, number]>();

export function bboxOf(key: object, pts: Pt[]): [number, number, number, number] {
    let b = bbCache.get(key);

    if (!b) {
        b = bbox(pts);
        bbCache.set(key, b);
    }

    return b;
}

export function waterD(s: Settlement, x: number, y: number, painted?: PaintedShore | null): number {
    let d = painted ? painted(x, y) : 1e9;

    if (s.river) d = Math.min(d, distPoly(s.river.pts, x, y) - s.river.w / 2);

    const cf = coastOf(s);

    if (cf) {
        const [u, v] = cf.toLocal(x, y);

        d = Math.min(d, v - cf.coastV(u));
    }

    for (const p of s.ponds) {
        const dd = distPoly(closed(p), x, y);

        d = Math.min(d, pip(p, x, y) ? -dd : dd);
    }

    return d;
}

export function waterGrad(s: Settlement, x: number, y: number, painted?: PaintedShore | null): [number, number] {
    const e = 3;

    const gx = waterD(s, x + e, y, painted) - waterD(s, x - e, y, painted);

    const gy = waterD(s, x, y + e, painted) - waterD(s, x, y - e, painted);

    const l = Math.hypot(gx, gy) || 1;

    return [gx / l, gy / l];
}

export interface Shore {
    x: number;
    y: number;
    gx: number;
    gy: number;
}

export function shoreOf(s: Settlement, x: number, y: number, painted?: PaintedShore | null): Shore | null {
    let px = x;

    let py = y;

    for (let i = 0; i < 4; i++) {
        const d = waterD(s, px, py, painted);

        if (d > 1e8) return null;

        const g = waterGrad(s, px, py, painted);

        px -= g[0] * d;
        py -= g[1] * d;
    }

    const g = waterGrad(s, px, py, painted);

    return { x: px, y: py, gx: g[0], gy: g[1] };
}

export interface NearRoad {
    d: number;
    x: number;
    y: number;
    a: number;
    r: SRoad;
    nx: number;
    ny: number;
}

export function nearRoad(s: Settlement, x: number, y: number, maxD: number): NearRoad | null {
    let best: Omit<NearRoad, 'nx' | 'ny'> | null = null;

    for (const r of s.roads) {
        const P = r.pts;

        const b = bboxOf(r, P);

        if (x < b[0] - maxD || x > b[2] + maxD || y < b[1] - maxD || y > b[3] + maxD) continue;

        for (let i = 1; i < P.length; i++) {
            const a = P[i - 1];

            const q = P[i];

            const dx = q[0] - a[0];

            const dy = q[1] - a[1];

            const t = nearestOnSegment(x, y, a[0], a[1], q[0], q[1]);

            const px = a[0] + dx * t;

            const py = a[1] + dy * t;

            const d = Math.hypot(x - px, y - py);

            if (d < maxD && (!best || d < best.d)) best = { d, x: px, y: py, a: Math.atan2(dy, dx), r };
        }
    }

    if (!best) return null;

    const sg = (x - best.x) * -Math.sin(best.a) + (y - best.y) * Math.cos(best.a) >= 0 ? 1 : -1;

    return { ...best, nx: -Math.sin(best.a) * sg, ny: Math.cos(best.a) * sg };
}

export function roadDist(s: Settlement, x: number, y: number): number {
    let m = 1e9;

    for (const r of s.roads) {
        const b = bboxOf(r, r.pts);

        const pad = r.w / 2 + 40;

        if (x < b[0] - pad || x > b[2] + pad || y < b[1] - pad || y > b[3] + pad) continue;

        m = Math.min(m, distPoly(r.pts, x, y) - r.w / 2);
    }

    return m;
}
