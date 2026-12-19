import {
    addWingsU,
    type Factory,
    houseAdd,
    localPt,
    mkUB,
    rkPick,
    sign,
    ui,
    upick,
    ur,
    wpick,
    yardFor,
} from '@/lib/utils/terrain/settlement/edit/factory-kit';
import { type Bundle, emptyBundle } from '@/lib/utils/terrain/settlement/edit/footprints';
import { nearRoad } from '@/lib/utils/terrain/settlement/edit/queries';

const FARM_FILLS = ['#9ab35c', '#a3b861', '#8fae55'];

const SHOP_COLS = ['#b8473a', '#3b6c8c', '#c79a2f', '#5a8a45', '#8a4b86'];

const house =
    (v: 's' | 'l' | 'L'): Factory =>
    (c, x, y, a, s) =>
        houseAdd(c, x, y, a, s, v);

export const mix: Factory = (c, x, y, a, s) =>
    houseAdd(
        c,
        x,
        y,
        a,
        s,
        wpick(c, [
            ['s', 0.4],
            ['l', 0.22],
            ['L', 0.2],
            ['pyr', 0.07],
            ['shed', 0.06],
        ] as const),
    );

export const hs = house('s');

export const hl = house('l');

export const hL = house('L');

export const farm: Factory = (c, x, y, a, s) => {
    const add = emptyBundle();

    const L = (u: number, v: number) => localPt({ x, y, a }, u, v);

    add.uyards.push({ id: c.nextId(), x, y, w: 74 * s, h: 56 * s, a, fill: upick(c, FARM_FILLS) });

    const h1 = L(-15 * s, -10 * s);

    const h2 = L(15 * s, 10 * s);

    const s3 = L(18 * s, -14 * s);

    const hs_ = L(-24 * s, 16 * s);

    const fm = mkUB(c, h1[0], h1[1], ur(c, 26, 32) * s, ur(c, 16, 19) * s, a, 'house', rkPick(c), { hip: false });

    addWingsU(c, fm, 1, 0.9);

    add.houses.push(fm);

    add.houses.push(
        mkUB(c, h2[0], h2[1], ur(c, 26, 30) * s, ur(c, 16, 18) * s, a + (c.rng() < 0.5 ? 0 : Math.PI / 2), 'barn', 'shingle', {
            hip: false,
            tone: 0.8,
            chim: false,
        }),
    );

    add.houses.push(mkUB(c, s3[0], s3[1], 9 * s, 7 * s, a, 'shed', 'thatch', { hip: false, chim: false, ht: 0.7 }));

    add.decor.push({ id: c.nextId(), t: 'hay', x: hs_[0], y: hs_[1] });

    return add;
};

export const tavern: Factory = (c, x, y, a, s) => {
    const add = emptyBundle();

    const sd = sign(c);

    const b = mkUB(c, x, y, ur(c, 34, 40) * s, ur(c, 22, 26) * s, a, 'house', upick(c, ['terracotta', 'shingle', 'slate'] as const), {
        hip: c.rng() < 0.35,
        chim: true,
        chim2: true,
        dorm: 1,
        ht: 1.2,
        tone: 1,
    });

    addWingsU(c, b, sd, 0.85);

    for (const wg of b.wings) wg.hip = b.hip;

    add.houses.push(b);

    if (c.opt.yards) add.uyards.push(yardFor(c, b, 7, { dirt: true, fill: '#b8a578' }));

    const sg = localPt(b, -b.w * 0.34, sd * (b.h / 2 + 4));

    add.decor.push({ id: c.nextId(), t: 'sign', x: sg[0], y: sg[1], a: b.a + (sd > 0 ? 0 : Math.PI) });

    const n = ui(c, 2, 3);

    for (let i = 0; i < n; i++) {
        const p = localPt(b, b.w * (0.1 + i * 0.09), sd * (b.h / 2 + 3.2));

        add.decor.push({ id: c.nextId(), t: 'barrel', x: p[0], y: p[1] });
    }

    return add;
};

export const smith: Factory = (c, x, y, a, s) => {
    const add = emptyBundle();

    const sd = sign(c);

    const b = mkUB(c, x, y, ur(c, 20, 25) * s, ur(c, 14, 17) * s, a, 'house', upick(c, ['stone', 'slate', 'shingle'] as const), {
        hip: false,
        chim: true,
        chimBig: true,
        chimS: [1, 1],
        ht: 1.1,
        dorm: 0,
    });

    add.houses.push(b);

    const sp = localPt(b, b.w / 2 + 5 * s, 0);

    add.houses.push(mkUB(c, sp[0], sp[1], 9 * s, Math.min(b.h - 2, 11 * s), a, 'shed', 'shingle', { hip: false, chim: false, ht: 0.7 }));

    if (c.opt.yards) add.uyards.push(yardFor(c, b, 8, { dirt: true, fill: '#9a8a68' }));

    const f = localPt(b, -b.w * 0.2, sd * (b.h / 2 + 5));

    add.decor.push({ id: c.nextId(), t: 'forge', x: f[0], y: f[1], a: b.a });

    return add;
};

export const shops: Factory = (c, x, y, a, s) => {
    const add = emptyBundle();

    const nr = nearRoad(c.s, x, y, 100);

    const n0 = [-Math.sin(a), Math.cos(a)];

    const f: 1 | -1 = nr ? (-nr.nx * n0[0] - nr.ny * n0[1] > 0 ? 1 : -1) : -1;

    const n = ui(c, 3, 5);

    const D = ur(c, 21, 25) * s;

    const ws = Array.from({ length: n }, () => ur(c, 14, 20) * s);

    const tot = ws.reduce((p, q) => p + q, 0);

    let u = -tot / 2;

    const ca = Math.cos(a);

    const sa = Math.sin(a);

    const base = rkPick(c);

    for (const wd of ws) {
        const uc = u + wd / 2;

        u += wd;

        const b = mkUB(c, x + uc * ca, y + uc * sa, D, wd, a + Math.PI / 2, 'house', c.rng() < 0.65 ? base : rkPick(c), {
            hip: false,
            ht: 1 + ur(c, 0, 0.25),
            chim: c.rng() < 0.55,
            dorm: 0,
        });

        b.awning = { col: upick(c, SHOP_COLS), f };

        add.houses.push(b);
    }

    return add;
};

export const well: Factory = (c, x, y, _a, s) => {
    const add = emptyBundle();

    add.decor.push({ id: c.nextId(), t: 'well', x, y, s });

    return add;
};

export const tree: Factory = (c, x, y) => {
    const add: Bundle = emptyBundle();

    const q = c.rng();

    let sp: 'oak' | 'birch' | 'pine' | 'bush' | 'poplar';

    let r: number;

    if (q < 0.4) {
        sp = 'oak';
        r = ur(c, 8, 15);
    } else if (q < 0.55) {
        sp = 'birch';
        r = ur(c, 7, 11);
    } else if (q < 0.7) {
        sp = 'pine';
        r = ur(c, 8, 13);
    } else if (q < 0.85) {
        sp = 'bush';
        r = ur(c, 3.5, 6);
    } else {
        sp = 'poplar';
        r = ur(c, 6, 9);
    }

    add.trees.push({ id: c.nextId(), x, y, r: r * Math.sqrt(c.opt.size), sp, j: c.rng() });

    return add;
};
