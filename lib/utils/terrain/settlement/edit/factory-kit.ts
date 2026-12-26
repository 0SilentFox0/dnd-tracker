import { protoType,ROOFS, ROOFSETS } from '@/lib/constants/terrain/settlement';
import { type Bundle, emptyBundle } from '@/lib/utils/terrain/settlement/edit/footprints';
import type { PaintedShore } from '@/lib/utils/terrain/settlement/edit/painted-shore';
import { rectCorners } from '@/lib/utils/terrain/settlement/geometry';
import { partsOf } from '@/lib/utils/terrain/settlement/parts';
import type { Pt, RoofKind, SBuilding, Settlement,SYard } from '@/types/maps/terrain';

export interface PlaceOptions {
    rot: number;
    size: number;
    yards: boolean;
    roof: RoofKind | 'auto';
    shape: 'auto' | 'gable' | 'hip' | 'pyramid';
    road: 'path' | 'dirt' | 'street';
    dens: number;
    rad: number;
}

export interface FactoryCtx {
    s: Settlement;
    painted?: PaintedShore | null;
    rng: () => number;
    opt: PlaceOptions;
    nextId(): number;
}

export type Factory = (ctx: FactoryCtx, x: number, y: number, a: number, size: number) => Bundle | null;

export const ur = (c: FactoryCtx, a: number, b: number): number => a + (b - a) * c.rng();

export const ui = (c: FactoryCtx, a: number, b: number): number => Math.floor(ur(c, a, b + 1));

export const upick = <T>(c: FactoryCtx, a: readonly T[]): T => a[Math.floor(c.rng() * a.length)];

export function wpick<T>(c: FactoryCtx, list: readonly (readonly [T, number])[]): T {
    let t = 0;

    for (const [, w] of list) t += w;

    let r = c.rng() * t;

    for (const [v, w] of list) {
        if ((r -= w) <= 0) return v;
    }

    return list[0][0];
}

export const sign = (c: FactoryCtx): 1 | -1 => (c.rng() < 0.5 ? 1 : -1);

export function rkPick(c: FactoryCtx): RoofKind {
    if (c.opt.roof !== 'auto') return c.opt.roof;

    const set = ROOFSETS[protoType(c.s.kind)];

    return c.rng() < 0.18 ? upick(c, ROOFS.filter((r) => r !== 'stone')) : upick(c, set);
}

export function mkUB(
    c: FactoryCtx,
    x: number,
    y: number,
    w: number,
    h: number,
    a: number,
    kind: SBuilding['kind'],
    rk: RoofKind,
    ex: Partial<SBuilding> = {},
): SBuilding {
    return {
        id: c.nextId(),
        x,
        y,
        w,
        h,
        a,
        kind,
        rk,
        tone: ur(c, 0.86, 1.1),
        tint: `hsl(${ui(c, 0, 360)},${ui(c, 15, 40)}%,${ui(c, 62, 92)}%)`,
        ox: ur(c, 0, 400),
        oy: ur(c, 0, 400),
        ps: ur(c, 0.115, 0.15),
        hip: c.rng() < 0.28,
        ht: 1,
        chim: c.rng() < 0.5,
        chimS: [sign(c), sign(c)],
        dorm: 0,
        wear: c.rng() < 0.45,
        wings: [],
        ...ex,
    };
}

export function addWingsU(c: FactoryCtx, b: SBuilding, sd: 1 | -1, chance: number, force = false): void {
    if (!force && c.rng() > chance) return;

    if (b.h < 12 || b.w < 18) return;

    const wl = b.h / 2 + ur(c, 5, 10);

    const ww = Math.min(b.h * ur(c, 0.7, 0.95), b.w * 0.5);

    const cc = ur(c, -0.28, 0.28) * b.w;

    b.wings.push({ c: cc, ww, wl, sd, hip: b.hip });

    if (c.rng() < 0.3 && b.w > 26) {
        b.wings.push({ c: cc > 0 ? -b.w * 0.28 : b.w * 0.28, ww: Math.min(b.h * 0.6, 10), wl: b.h / 2 + ur(c, 3, 6), sd: -sd as 1 | -1, hip: b.hip });
    }
}

const YARD_FILLS = ['#9ab35c', '#a3b861', '#8fae55', '#a8ba68'];

export function yardFor(c: FactoryCtx, b: SBuilding, m: number, ex: Partial<SYard> = {}): SYard {
    const ca = Math.cos(b.a);

    const sa = Math.sin(b.a);

    let u0 = 1e9;

    let u1 = -1e9;

    let v0 = 1e9;

    let v1 = -1e9;

    for (const p of partsOf(b)) {
        for (const q of rectCorners(p)) {
            const du = q[0] - b.x;

            const dv = q[1] - b.y;

            const u = du * ca + dv * sa;

            const v = -du * sa + dv * ca;

            u0 = Math.min(u0, u);
            u1 = Math.max(u1, u);
            v0 = Math.min(v0, v);
            v1 = Math.max(v1, v);
        }
    }

    u0 -= m;
    u1 += m;
    v0 -= m;
    v1 += m;

    const cu = (u0 + u1) / 2;

    const cv = (v0 + v1) / 2;

    return {
        id: c.nextId(),
        x: b.x + cu * ca - cv * sa,
        y: b.y + cu * sa + cv * ca,
        w: u1 - u0,
        h: v1 - v0,
        a: b.a,
        fill: upick(c, YARD_FILLS),
        ...ex,
    };
}

export const localPt = (b: { x: number; y: number; a: number }, u: number, v: number): Pt => {
    const ca = Math.cos(b.a);

    const sa = Math.sin(b.a);

    return [b.x + u * ca - v * sa, b.y + u * sa + v * ca];
};

export function houseAdd(c: FactoryCtx, x: number, y: number, a: number, size: number, v: 's' | 'l' | 'L' | 'pyr' | 'shed'): Bundle {
    const add = emptyBundle();

    const b = mkHouse(c, x, y, a, size, v);

    add.houses.push(b);

    if (c.opt.yards && v !== 'shed') add.uyards.push(yardFor(c, b, ur(c, 4, 8)));

    return add;
}

function mkHouse(c: FactoryCtx, x: number, y: number, a: number, s: number, v: 's' | 'l' | 'L' | 'pyr' | 'shed'): SBuilding {
    if (v === 'shed') {
        return mkUB(c, x, y, ur(c, 8, 12) * s, ur(c, 6, 9) * s, a, 'shed', upick(c, ['shingle', 'thatch'] as const), { hip: false, chim: false, ht: 0.7 });
    }

    const D = {
        s: [ur(c, 19, 27), ur(c, 13, 17)],
        l: [ur(c, 30, 40), ur(c, 19, 25)],
        L: [ur(c, 24, 34), ur(c, 15, 20)],
        pyr: [ur(c, 15, 19), 0],
    }[v];

    const w = D[0] * s;

    let h = D[1] * s;

    if (v === 'pyr') h = w * ur(c, 0.92, 1.08);

    const b = mkUB(c, x, y, w, h, a, 'house', rkPick(c), {});

    if (v === 'pyr') {
        b.hip = true;
        b.pyr = true;
        b.chim = c.rng() < 0.3;
    }

    const shape = c.opt.shape;

    if (shape === 'gable') b.hip = false;
    else if (shape === 'hip') b.hip = true;
    else if (shape === 'pyramid' && v !== 'pyr') {
        b.hip = true;
        b.pyr = true;
        b.w = b.h * ur(c, 1, 1.12);
    }

    if (v === 'L') addWingsU(c, b, sign(c), 1, true);
    else if (v === 'l') {
        if (w > 26 && h > 15 && c.rng() < 0.4) b.dorm = 1;

        addWingsU(c, b, sign(c), 0.25);
    } else if (v === 's') addWingsU(c, b, sign(c), 0.12, true);

    for (const wg of b.wings) wg.hip = b.hip && !b.pyr;

    return b;
}

export function tempIds(): () => number {
    let n = 0;

    return () => ++n;
}
