import type { GenCtx } from '@/lib/utils/terrain/generate/settlement/context';
import { catmull, segInt } from '@/lib/utils/terrain/settlement/geometry';
import { buildCoastFns } from '@/lib/utils/terrain/settlement/scene';
import type { Pt } from '@/types/maps/terrain';

const TAU = Math.PI * 2;

export function setupCoast(g: GenCtx): void {
    const { o, M, W, H, rr, ri, isV, isC } = g;

    if (!o.coast) return;

    const side = ri(0, 3) as 0 | 1 | 2 | 3;

    const len = side % 2 ? H : W;

    const base = rr(120, 170);

    const amp = rr(50, 90);

    const off = rr(0, 50);

    const coast = { side, base, amp, off, len, pts: [] as Pt[] };

    const cf = buildCoastFns(g.N, W, H, coast);

    g.cf = cf;

    for (let u = -60; u <= len + 60; u += 8) coast.pts.push(cf.toWorld(u, cf.coastV(u)));

    M.coast = coast;

    const away = [[0, 1], [-1, 0], [0, -1], [1, 0]][side];

    const push = isV ? 60 : isC ? 130 : 100;

    g.cx += away[0] * push;
    g.cy += away[1] * push;

    // the shore depends on `u` alone, and a whole row or column of cells shares it
    const shore = new Map<number, number>();

    const shoreAt = (u: number) => {
        const known = shore.get(u) ?? cf.coastV(u);

        shore.set(u, known);

        return known;
    };

    // `toLocal` on numbers: a pair for each of the cells is most of the work
    const inSea = [
        (x: number, y: number) => y < shoreAt(x),
        (x: number, y: number) => W - x < shoreAt(y),
        (x: number, y: number) => H - y < shoreAt(x),
        (x: number, y: number) => x < shoreAt(y),
    ][side];

    g.markWhere(inSea, 4);
}

export function setupRiver(g: GenCtx): void {
    const { o, M, rr, R, N, isV, isC, LL } = g;

    if (!o.river) return;

    const rw = isV ? 26 : isC ? 40 : 34;

    let ang: number;

    if (o.coast && M.coast) {
        const aw = [[0, -1], [1, 0], [0, 1], [-1, 0]][M.coast.side];

        ang = Math.atan2(aw[1], aw[0]) + rr(-0.35, 0.35);
    } else {
        ang = rr(0, TAU);
    }

    const d = [Math.cos(ang), Math.sin(ang)];

    const pn = [-d[1], d[0]];

    const lat0 = (isV ? rr(150, 210) : rr(60, 120)) * (R() < 0.5 ? -1 : 1);

    const ctrl: Pt[] = [];

    const off = rr(0, 50);

    const A = isV ? 170 : 150;

    for (let t = -LL; t <= LL; t += 120) {
        const la = lat0 + A * (N.fbm(t / 340 + off, 3.3, 3) - N.fbm(off, 3.3, 3)) * 2;

        ctrl.push([g.cx + d[0] * t + pn[0] * la, g.cy + d[1] * t + pn[1] * la]);
    }

    const pts = catmull(ctrl, 6);

    M.river = { pts, w: rw };
    g.markLine(pts, rw + (isV ? 18 : 14));
}

export function bridgesFor(g: GenCtx, path: Pt[], w: number): void {
    const { M } = g;

    if (!M.river) return;

    const P = M.river.pts;

    let found = 0;

    for (let i = 1; i < path.length && found < 2; i++) {
        for (let j = 1; j < P.length; j++) {
            const h = segInt(path[i - 1], path[i], P[j - 1], P[j]);

            if (h) {
                const a = Math.atan2(path[i][1] - path[i - 1][1], path[i][0] - path[i - 1][0]);

                M.bridges.push({ id: g.id(), x: h.x, y: h.y, a, w: w * 0.75 + 4, l: M.river.w + 24 });
                found++;
                break;
            }
        }
    }
}

export function waterworks(g: GenCtx): void {
    const { M, cf, rr, ri, R, isV, isC, o, Rw } = g;

    const spots: { a: Pt; b: Pt; w: number }[] = [];

    if (M.coast && cf) {
        const [uc] = cf.toLocal(g.cx, g.cy);

        const n = isV ? 2 : isC ? 4 : 3;

        for (let k = 0; k < n; k++) {
            const u = uc + (k - (n - 1) / 2) * (isV ? 110 : 150) + rr(-30, 30);

            const v = cf.coastV(u);

            const a = cf.toWorld(u, v + 6);

            const b = cf.toWorld(u, v - rr(34, 66));

            spots.push({ a, b, w: 8 });
        }

        const nb = isV ? 3 : 7;

        for (let k = 0; k < nb; k++) {
            const u = uc + rr(-g.W * 0.45, g.W * 0.45);

            const v = cf.coastV(u) - rr(45, 150);

            const p = cf.toWorld(u, v);

            M.boats.push({ id: g.id(), x: p[0], y: p[1], a: rr(0, TAU), len: rr(14, 22), sail: R() < 0.45, hue: ri(0, 360) });
        }

        if (isC || o.kind === 'town') {
            const u = uc + rr(-120, 120);

            const v = cf.coastV(u) - rr(150, 200);

            const p = cf.toWorld(u, v);

            if (v > 0) M.boats.push({ id: g.id(), x: p[0], y: p[1], a: rr(0, TAU), len: 62, ship: true });
        }
    }

    if (M.river) {
        const P = M.river.pts;

        const lim = isV ? 280 : Rw * 0.95;

        let last = -99;

        let cnt = 0;

        for (let i = 6; i < P.length - 6 && cnt < (isV ? 2 : 4); i += 1) {
            const p = P[i];

            if (Math.hypot(p[0] - g.cx, p[1] - g.cy) > lim) continue;

            if (i - last < 30) continue;

            if (R() < 0.7) continue;

            const q = P[i + 2];

            const a = Math.atan2(q[1] - p[1], q[0] - p[0]);

            const sd = R() < 0.5 ? 1 : -1;

            const nx = -Math.sin(a) * sd;

            const ny = Math.cos(a) * sd;

            spots.push({
                a: [p[0] + nx * (M.river.w / 2 + 6), p[1] + ny * (M.river.w / 2 + 6)],
                b: [p[0] - nx * (M.river.w * 0.32), p[1] - ny * (M.river.w * 0.32)],
                w: 6,
            });
            last = i;
            cnt++;
            M.boats.push({
                id: g.id(),
                x: p[0] + Math.cos(a) * 9 - nx * (M.river.w * 0.2),
                y: p[1] + Math.sin(a) * 9 - ny * (M.river.w * 0.2),
                a: a + rr(-0.1, 0.1),
                len: rr(11, 15),
                sail: false,
                hue: ri(0, 360),
            });
        }

        for (let k = 0; k < 2; k++) {
            const i = ri(10, P.length - 10);

            const p = P[i];

            if (Math.hypot(p[0] - g.cx, p[1] - g.cy) > lim * 1.2) continue;

            const q = P[i + 2];

            M.boats.push({
                id: g.id(),
                x: p[0],
                y: p[1],
                a: Math.atan2(q[1] - p[1], q[0] - p[0]) + rr(-0.1, 0.1),
                len: rr(12, 16),
                sail: false,
                hue: ri(0, 360),
            });
        }
    }

    M.docks = spots.map((s) => ({ id: g.id(), ...s }));
}
