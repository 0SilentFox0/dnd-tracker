import { clamp } from '@/lib/utils/common/clamp';
import {
    type Factory,
    mkUB,
    ui,
    upick,
    ur,
} from '@/lib/utils/terrain/settlement/edit/factory-kit';
import { emptyBundle } from '@/lib/utils/terrain/settlement/edit/footprints';
import { shoreOf, waterD } from '@/lib/utils/terrain/settlement/edit/queries';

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
