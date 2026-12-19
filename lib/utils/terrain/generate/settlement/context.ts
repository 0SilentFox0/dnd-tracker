import { protoType } from '@/lib/constants/terrain/settlement';
import { KIND_PARAMS } from '@/lib/utils/terrain/generate/settlement/kinds';
import { bbox, centroid, distPoly, pip, rectCorners } from '@/lib/utils/terrain/settlement/geometry';
import { partsOf } from '@/lib/utils/terrain/settlement/parts';
import { hashSeed, makeNoise, mulberry32, type ProtoNoise } from '@/lib/utils/terrain/settlement/rng';
import { type CoastFns, emptySettlement } from '@/lib/utils/terrain/settlement/scene';
import type { Pt, RoofKind, SBuilding, Settlement, SettlementKind } from '@/types/terrain';

export interface GenOpts {
    seedKey: string;
    kind: SettlementKind;
    w: number;
    h: number;
    wall: boolean;
    river: boolean;
    coast: boolean;
    clear?: boolean;
}

export interface GenCtx {
    W: number;
    H: number;
    LL: number;
    isV: boolean;
    isC: boolean;
    Rw: number;
    o: GenOpts;
    R(): number;
    rr(a: number, b: number): number;
    pick<T>(a: readonly T[]): T;
    ri(a: number, b: number): number;
    N: ProtoNoise;
    blocked(x: number, y: number): boolean;
    markCircle(x: number, y: number, r: number): void;
    markLine(pts: Pt[], w: number): void;
    markPoly(p: Pt[]): void;
    markWhere(pred: (x: number, y: number) => boolean, dilate: number): void;
    polyFree(p: Pt[], step?: number): boolean;
    M: Settlement;
    cx: number;
    cy: number;
    cf: CoastFns | null;
    id(): number;
    mkB(x: number, y: number, w: number, h: number, a: number, kind: SBuilding['kind'], rk: RoofKind, extra?: Partial<SBuilding>): SBuilding;
    addWings(b: SBuilding, sd: 1 | -1, chance: number, fit: ((q: Pt[]) => boolean) | null): void;
    inWater(x: number, y: number, m?: number): boolean;
    inCoast(x: number, y: number): boolean;
}

const GS = 2;

export function createGenCtx(o: GenOpts): GenCtx {
    const { w: W, h: H } = o;

    const type = protoType(o.kind);

    const R = mulberry32(hashSeed(`${o.seedKey}|${type}`));

    const N = makeNoise(R);

    const rr = (a: number, b: number) => a + (b - a) * R();

    const pick = <T>(a: readonly T[]): T => a[Math.floor(R() * a.length)];

    const ri = (a: number, b: number) => Math.floor(rr(a, b + 1));

    const isV = type === 'village';

    const isC = type === 'city';

    const M = emptySettlement({ w: W, h: H }, o.seedKey, o.kind);

    M.opts = { wall: o.wall, river: o.river, coast: o.coast };
    M.biome = R() < 0.7 ? 'savanna-grass-1' : 'jungle-floor-2';

    const GW = Math.ceil(W / GS);

    const GH = Math.ceil(H / GS);

    const G = new Uint8Array(GW * GH);

    const blocked = (x: number, y: number) =>
        x < 4 || y < 4 || x >= W - 4 || y >= H - 4 ? true : G[((y / GS) | 0) * GW + ((x / GS) | 0)] > 0;

    const markCircle = (x: number, y: number, r: number) => {
        for (let j = Math.max(0, ((y - r) / GS) | 0); j <= Math.min(GH - 1, ((y + r) / GS) | 0); j++) {
            for (let i = Math.max(0, ((x - r) / GS) | 0); i <= Math.min(GW - 1, ((x + r) / GS) | 0); i++) {
                const dx = i * GS + 1 - x;

                const dy = j * GS + 1 - y;

                if (dx * dx + dy * dy <= r * r) G[j * GW + i] = 1;
            }
        }
    };

    const markLine = (pts: Pt[], w: number) => {
        const r = w / 2;

        for (let i = 1; i < pts.length; i++) {
            const a = pts[i - 1];

            const b = pts[i];

            const L = Math.hypot(b[0] - a[0], b[1] - a[1]);

            const k = Math.max(1, Math.ceil(L / 2));

            for (let j = 0; j <= k; j++) markCircle(a[0] + ((b[0] - a[0]) * j) / k, a[1] + ((b[1] - a[1]) * j) / k, r);
        }
    };

    const markPoly = (p: Pt[]) => {
        const [x0, y0, x1, y1] = bbox(p);

        for (let j = Math.max(0, (y0 / GS) | 0); j <= Math.min(GH - 1, (y1 / GS) | 0); j++) {
            for (let i = Math.max(0, (x0 / GS) | 0); i <= Math.min(GW - 1, (x1 / GS) | 0); i++) {
                if (pip(p, i * GS + 1, j * GS + 1)) G[j * GW + i] = 1;
            }
        }
    };

    const markWhere = (pred: (x: number, y: number) => boolean, dilate: number) => {
        for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) if (pred(i * GS, j * GS)) G[j * GW + i] = 1;

        const g2 = G.slice();

        for (let j = 0; j < GH; j++) {
            for (let i = 0; i < GW; i++) {
                if (!g2[j * GW + i]) continue;

                for (let dj = -dilate; dj <= dilate; dj++) {
                    for (let di = -dilate; di <= dilate; di++) {
                        const a = i + di;

                        const b = j + dj;

                        if (a >= 0 && b >= 0 && a < GW && b < GH) G[b * GW + a] = 1;
                    }
                }
            }
        }
    };

    const polyFree = (p: Pt[], step = GS * 2) => {
        const [x0, y0, x1, y1] = bbox(p);

        for (let y = y0; y <= y1; y += step) {
            for (let x = x0; x <= x1; x += step) {
                if (pip(p, x, y) && blocked(x, y)) return false;
            }
        }

        const c = centroid(p);

        for (const q of p) {
            if (blocked(q[0] * 0.92 + c[0] * 0.08, q[1] * 0.92 + c[1] * 0.08)) return false;
        }

        return true;
    };

    let nextId = 1;

    const g: GenCtx = {
        W,
        H,
        LL: Math.hypot(W, H),
        isV,
        isC,
        Rw: KIND_PARAMS[o.kind].rw,
        o,
        R,
        rr,
        pick,
        ri,
        N,
        blocked,
        markCircle,
        markLine,
        markPoly,
        markWhere,
        polyFree,
        M,
        cx: W / 2 + rr(-40, 40),
        cy: H / 2 + rr(-30, 30),
        cf: null,
        id: () => nextId++,
        inCoast: (x, y) => {
            if (!g.cf) return false;

            const [u, v] = g.cf.toLocal(x, y);

            return v < g.cf.coastV(u);
        },
        inWater: (x, y, m = 0) => {
            return g.inCoast(x, y) || inRiver(x, y, m);
        },
        mkB: (x, y, w, h, a, kind, rk, extra) => ({
            id: g.id(),
            x,
            y,
            w,
            h,
            a,
            kind,
            rk,
            tone: rr(0.86, 1.1),
            tint: `hsl(${ri(0, 360)},${ri(15, 40)}%,${ri(62, 92)}%)`,
            ox: rr(0, 400),
            oy: rr(0, 400),
            ps: rr(0.115, 0.15),
            hip: R() < 0.28,
            ht: 1,
            chim: R() < 0.5,
            chimS: [R() < 0.5 ? 1 : -1, R() < 0.5 ? 1 : -1],
            dorm: 0,
            wear: R() < 0.45,
            wings: [],
            ...extra,
        }),
        addWings: (b, sd, chance, fit) => {
            if (R() > chance || b.h < 12 || b.w < 18) return;

            const wl = b.h / 2 + rr(5, 10);

            const ww = Math.min(b.h * rr(0.7, 0.95), b.w * 0.5);

            const c = rr(-0.28, 0.28) * b.w;

            const wing = { c, ww, wl, sd, hip: b.hip };

            const wp = partsOf({ ...b, wings: [wing] })[1];

            if (fit && !fit(rectCorners(wp))) return;

            b.wings.push(wing);

            if (R() < 0.5 && b.w > 26) {
                const w2 = {
                    c: c > 0 ? -b.w * 0.28 : b.w * 0.28,
                    ww: Math.min(b.h * 0.6, 10),
                    wl: b.h / 2 + rr(3, 6),
                    sd: -sd as 1 | -1,
                    hip: b.hip,
                };

                if (!fit || fit(rectCorners(partsOf({ ...b, wings: [w2] })[1]))) b.wings.push(w2);
            }
        },
    };

    const inRiver = (x: number, y: number, m: number) =>
        !!g.M.river && distPoly(g.M.river.pts, x, y) < g.M.river.w / 2 + m;

    return g;
}
