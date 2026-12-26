import { clamp } from '@/lib/utils/common/clamp';
import {
    type Factory,
    type FactoryCtx,
    localPt,
    mkUB,
    ui,
    upick,
    ur,
} from '@/lib/utils/terrain/settlement/edit/factory-kit';
import { emptyBundle } from '@/lib/utils/terrain/settlement/edit/footprints';
import { type Bundle } from '@/lib/utils/terrain/settlement/edit/footprints';
import { addGate } from '@/lib/utils/terrain/settlement/edit/gates';
import { shoreOf, waterD } from '@/lib/utils/terrain/settlement/edit/queries';
import { rectCorners } from '@/lib/utils/terrain/settlement/geometry';
import type { SYard } from '@/types/terrain';

const STALL_COLS = ['#b8473a', '#3b6c8c', '#c79a2f', '#5a8a45', '#8a4b86'];

function graves(
    c: FactoryCtx,
    add: Bundle,
    y: SYard,
    n: number,
    skip: (u: number, v: number) => boolean
): void {
    const ca = Math.cos(y.a);

    const sa = Math.sin(y.a);

    for (let k = 0; k < n * 4 && add.decor.length < n; k++) {
        const u = ur(c, -1, 1) * (y.w / 2 - 6);

        const v = ur(c, -1, 1) * (y.h / 2 - 6);

        if (skip(u, v)) continue;

        add.decor.push({
            id: c.nextId(),
            t: 'grave',
            x: y.x + u * ca - v * sa,
            y: y.y + u * sa + v * ca,
            a: ur(c, -0.2, 0.2),
        });
    }
}

function yardTrees(c: FactoryCtx, add: Bundle, y: SYard, n: number): void {
    const ca = Math.cos(y.a);

    const sa = Math.sin(y.a);

    for (let i = 0; i < n; i++) {
        const u = (i % 2 ? 1 : -1) * (y.w / 2 - 9);

        const v = (i < 2 ? -1 : 1) * (y.h / 2 - 9);

        add.trees.push({
            id: c.nextId(),
            x: y.x + u * ca - v * sa,
            y: y.y + u * sa + v * ca,
            r: ur(c, 8, 11),
            sp: upick(c, ['oak', 'poplar'] as const),
            j: c.rng(),
        });
    }
}

export const church: Factory = (c, x, y, a, s) => {
    const add = emptyBundle();

    const ca = Math.cos(a);

    const sa = Math.sin(a);

    const ch = mkUB(c, x, y, 40 * s, 20 * s, a, 'church', 'stone', {
        hip: false,
        ht: 1.6,
        chim: false,
        tone: 1,
    });

    ch.parts = [
        {
            x: x - ca * 3 * s,
            y: y - sa * 3 * s,
            w: 34 * s,
            h: 20 * s,
            a,
            hip: false,
            rk: 'slate',
        },
        {
            x: x - ca * 24 * s,
            y: y - sa * 24 * s,
            w: 12 * s,
            h: 12 * s,
            a,
            hip: true,
            pyr: true,
            rk: 'slate',
            ht: 2.4,
        },
        ...([1, -1] as const).map((sd) => ({
            x: x + ca * 4 * s + Math.cos(a + (sd * Math.PI) / 2) * 7 * s,
            y: y + sa * 4 * s + Math.sin(a + (sd * Math.PI) / 2) * 7 * s,
            w: 14 * s,
            h: 14 * s,
            a: a + (sd * Math.PI) / 2,
            cut: true as const,
            hip: false,
            rk: 'slate' as const,
        })),
    ];

    ch.post = [
        {
            t: 'apse',
            x: x + ca * 20 * s,
            y: y + sa * 20 * s,
            a,
            r: 8.5 * s,
            rk: 'slate',
        },
    ];

    add.houses.push(ch);

    const yd: SYard = {
        id: c.nextId(),
        x: x - ca * 2 * s,
        y: y - sa * 2 * s,
        w: 80 * s,
        h: 64 * s,
        a,
        churchyard: true,
    };

    add.uyards.push(yd);

    graves(
        c,
        add,
        yd,
        ui(c, 6, 10),
        (u, v) => Math.abs(u) < 32 * s && Math.abs(v) < 20 * s
    );

    yardTrees(c, add, yd, 2);

    return add;
};

export const cathedral: Factory = (c, x, y, a, s) => {
    const add = emptyBundle();

    const sc = 0.85 * s;

    const ca = Math.cos(a);

    const sa = Math.sin(a);

    const rk = upick(c, ['slate', 'lead', 'slate'] as const);

    const NL = 78 * sc;

    const NH = 26 * sc;

    const b = mkUB(c, x, y, NL, NH, a, 'cathedral', rk, {
        hip: false,
        ht: 1.8,
        chim: false,
        tone: 1,
    });

    const nave = {
        x: x - ca * 6 * sc,
        y: y - sa * 6 * sc,
        w: NL,
        h: NH,
        a,
        hip: false,
        rk,
    };

    const trans = ([1, -1] as const).map((sd) => {
        const px = x + ca * (NL * 0.08);

        const py = y + sa * (NL * 0.08);

        const aa = a + (sd * Math.PI) / 2;

        const wl = NH / 2 + NL * 0.2;

        return {
            x: px + (Math.cos(aa) * wl) / 2,
            y: py + (Math.sin(aa) * wl) / 2,
            w: wl,
            h: NH * 0.82,
            a: aa,
            cut: true as const,
            hip: false,
            rk,
        };
    });

    const tower = {
        x: x - ca * (NL / 2 + 6 * sc) + ca * (-6 * sc),
        y: y - sa * (NL / 2 + 6 * sc) + sa * (-6 * sc),
        w: 19 * sc,
        h: 19 * sc,
        a,
        hip: true,
        pyr: true as const,
        rk: 'lead' as const,
        ht: 3,
    };

    const apse = {
        t: 'apse' as const,
        x: x - ca * 6 * sc + (ca * NL) / 2,
        y: y - sa * 6 * sc + (sa * NL) / 2,
        a,
        r: NH / 2,
        rk,
    };

    b.parts = [nave, ...trans, tower];

    b.post = [
        apse,
        {
            t: 'cone',
            x: tower.x + Math.cos(a + 2.4) * 10 * sc,
            y: tower.y + Math.sin(a + 2.4) * 10 * sc,
            r: 4.5 * sc,
            rk: 'slate',
        },
    ];

    b.pre = [];

    for (const sd of [1, -1]) {
        for (let k = -3; k <= 3; k++) {
            if (k === 0) continue;

            b.pre.push({
                t: 'butt',
                x:
                    nave.x +
                    ca * k * NL * 0.12 -
                    Math.sin(a) * sd * (NH / 2 + 1.5),
                y:
                    nave.y +
                    sa * k * NL * 0.12 +
                    Math.cos(a) * sd * (NH / 2 + 1.5),
                a,
                w: 3.4,
                h: 5,
            });
        }
    }

    add.houses.push(b);

    const yd: SYard = {
        id: c.nextId(),
        x: x - ca * 8 * sc,
        y: y - sa * 8 * sc,
        w: NL + 64 * sc,
        h: NL * 0.62 + 40 * sc,
        a,
        churchyard: true,
    };

    add.uyards.push(yd);

    graves(
        c,
        add,
        yd,
        ui(c, 10, 16),
        (u, v) => Math.abs(u) < NL * 0.6 && Math.abs(v) < NH * 0.9 + NL * 0.14
    );

    yardTrees(c, add, yd, 3);

    return add;
};

export const temple: Factory = (c, x, y, _a, s) => {
    const add = emptyBundle();

    const r = ur(c, 15, 18) * s;

    const b = mkUB(c, x, y, r * 2, r * 2, 0, 'dome', 'lead', { ht: 2 });

    b.r = r;

    add.houses.push(b);

    const yd: SYard = {
        id: c.nextId(),
        x,
        y,
        w: r * 2 + 36 * s,
        h: r * 2 + 36 * s,
        a: 0,
        churchyard: true,
    };

    add.uyards.push(yd);

    yardTrees(c, add, yd, 2);

    return add;
};

export const hall: Factory = (c, x, y, a, s) => {
    const add = emptyBundle();

    const hw = 22 * s;

    const hh = 9.5 * s;

    add.houses.push(
        mkUB(c, x, y, hw * 2, hh * 2, a, 'hall', 'terracotta', {
            hip: false,
            ht: 1.3,
            chim: false,
            tone: 1,
            pillars: true,
        })
    );

    const pw = hw * 2 + 56 * s;

    const ph = hh * 2 + 50 * s;

    add.uplazas.push({
        id: c.nextId(),
        poly: rectCorners({ x, y, w: pw, h: ph, a }),
    });

    const ca = Math.cos(a);

    const sa = Math.sin(a);

    for (const sd of [-1, 1]) {
        for (let u = -pw / 2 + 16 * s; u <= pw / 2 - 14 * s; u += 20 * s) {
            if (c.rng() < 0.25) continue;

            const v = sd * (hh + 16 * s);

            add.stalls.push({
                id: c.nextId(),
                x: x + u * ca - v * sa,
                y: y + u * sa + v * ca,
                w: 14,
                h: 9,
                a: a + ur(c, -0.05, 0.05),
                col: upick(c, STALL_COLS),
            });
        }
    }

    return add;
};

export const castle: Factory = (c, x, y, a, s) => {
    const add = emptyBundle();

    const bw = 150 * s;

    const bh = 112 * s;

    const poly = rectCorners({ x, y, w: bw, h: bh, a });

    const L = (u: number, v: number) => localPt({ x, y, a }, u, v);

    add.ubaileys.push({ id: c.nextId(), poly });

    add.uwalls.push({ id: c.nextId(), run: [...poly, poly[0]] });

    for (const q of poly)
        add.utowers.push({
            id: c.nextId(),
            x: q[0],
            y: q[1],
            r: 9.5 * s,
            roof: 'slate',
            castle: true,
            cone: true,
        });

    add.houses.push(
        mkUB(c, x, y, 54 * s, 38 * s, a, 'keep', 'slate', {
            hip: true,
            ht: 2.4,
            chim: false,
            tone: 0.95,
        })
    );

    const g = L(0, bh / 2);

    addGate(add, { x: g[0], y: g[1], a: a + Math.PI / 2 }, c.nextId, 11 * s);

    const placed: ReturnType<typeof mkUB>[] = [];

    for (let t = 0; t < 60 && placed.length < 3; t++) {
        const u = ur(c, -1, 1) * (bw / 2 - 24 * s);

        const v = ur(c, -1, 1) * (bh / 2 - 22 * s);

        if (Math.abs(u) < 46 * s && Math.abs(v) < 36 * s) continue;

        if (v > bh / 2 - 34 * s && Math.abs(u) < 26 * s) continue;

        const p = L(u, v);

        const hb = mkUB(
            c,
            p[0],
            p[1],
            ur(c, 16, 22) * s,
            ur(c, 11, 15) * s,
            a + (c.rng() < 0.5 ? 0 : Math.PI / 2),
            'house',
            upick(c, ['slate', 'shingle'] as const),
            {
                hip: false,
            }
        );

        if (placed.some((o) => Math.hypot(o.x - p[0], o.y - p[1]) < 26 * s))
            continue;

        placed.push(hb);
    }

    add.houses.push(...placed);

    return add;
};

export const windmill: Factory = (c, x, y, _a, s) => {
    const add = emptyBundle();

    add.decor.push({
        id: c.nextId(),
        t: 'windmill',
        x,
        y,
        a: c.opt.rot + ur(c, 0, 0.6),
        s,
    });

    return add;
};

export const tower: Factory = (c, x, y, _a, s) => {
    const add = emptyBundle();

    const shape = c.opt.shape;

    const cone =
        shape === 'pyramid' || shape === 'hip'
            ? true
            : shape === 'gable'
              ? false
              : c.rng() < 0.6;

    add.utowers.push({
        id: c.nextId(),
        x,
        y,
        r: ur(c, 9, 11.5) * s,
        cone,
        roof: upick(c, ['slate', 'terra', 'slate'] as const),
        free: true,
    });

    return add;
};

export const watermill: Factory = (c, x, y, _a, s) => {
    const sh = shoreOf(c.s, x, y, c.painted);

    if (!sh || Math.hypot(sh.x - x, sh.y - y) > 80) return null;

    const add = emptyBundle();

    const ta = Math.atan2(sh.gy, sh.gx) + Math.PI / 2;

    const h = ur(c, 18, 21) * s;

    const w = ur(c, 28, 33) * s;

    add.houses.push(
        mkUB(
            c,
            sh.x + sh.gx * (h / 2 + 5),
            sh.y + sh.gy * (h / 2 + 5),
            w,
            h,
            ta,
            'house',
            'shingle',
            { hip: false, ht: 1.3, chim: true }
        )
    );

    add.decor.push({
        id: c.nextId(),
        t: 'wheel',
        x: sh.x - sh.gx * 5,
        y: sh.y - sh.gy * 5,
        a: ta,
    });

    return add;
};

export const dock: Factory = (c, x, y, _a, s) => {
    const sh = shoreOf(c.s, x, y, c.painted);

    if (!sh || Math.hypot(sh.x - x, sh.y - y) > 90) return null;

    const add = emptyBundle();

    let len = 40 * s;

    let inside = false;

    let tOut: number | null = null;

    for (let t = 3; t <= 90; t += 2) {
        const d = waterD(c.s, sh.x - sh.gx * t, sh.y - sh.gy * t, c.painted);

        if (d < -5) inside = true;

        if (inside && d > -1) {
            tOut = t;

            break;
        }
    }

    if (tOut) len = Math.min(len, clamp(tOut * 0.7, 14, Infinity));

    if (!tOut)
        while (
            len < 90 &&
            waterD(c.s, sh.x - sh.gx * len, sh.y - sh.gy * len, c.painted) > -4
        )
            len += 4;

    const w = ur(c, 6, 8) * Math.min(1.2, s);

    const st: [number, number] = [sh.x + sh.gx * 5, sh.y + sh.gy * 5];

    const en: [number, number] = [sh.x - sh.gx * len, sh.y - sh.gy * len];

    add.docks.push({ id: c.nextId(), a: st, b: en, w });

    if (c.rng() < 0.6) {
        const ang = Math.atan2(en[1] - st[1], en[0] - st[0]);

        const sd = c.rng() < 0.5 ? 1 : -1;

        const k = 0.55 + 0.3 * c.rng();

        add.boats.push({
            id: c.nextId(),
            x: st[0] + (en[0] - st[0]) * k - sh.gy * sd * (w / 2 + 7),
            y: st[1] + (en[1] - st[1]) * k + sh.gx * sd * (w / 2 + 7),
            a: ang + ur(c, -0.08, 0.08),
            len: ur(c, 11, 15),
            sail: false,
            hue: ui(c, 0, 360),
        });
    }

    return add;
};
