import { clamp } from '@/lib/utils/common/clamp';
import type { GenCtx } from '@/lib/utils/terrain/generate/settlement/context';
import { insetConvex, nearestIdx, rectCorners } from '@/lib/utils/terrain/settlement/geometry';
import type { Pt, SPart } from '@/types/maps/terrain';

const TAU = Math.PI * 2;

export function placeChurch(g: GenCtx, hubs: Pt[], main: Pt[]): void {
    const { M, rr, ri, R, pick } = g;

    for (let tries = 0; tries < 120; tries++) {
        const hb = hubs[Math.min(hubs.length - 1, tries % 3 === 0 ? 0 : 1)];

        const ai = nearestIdx(main, hb[0], hb[1]);

        const idx = clamp(ai + ri(-12, 12), 1, main.length - 3);

        const p = main[idx];

        const q = main[idx + 1];

        const a = Math.atan2(q[1] - p[1], q[0] - p[0]);

        const sd = R() < 0.5 ? 1 : -1;

        const x = p[0] - Math.sin(a) * sd * rr(48, 62);

        const y = p[1] + Math.cos(a) * sd * rr(48, 62);

        const yard = { x, y, w: 76, h: 62, a };

        if (!g.polyFree(rectCorners(yard), 3) || g.inWater(x, y, 18)) continue;

        g.markPoly(rectCorners(yard, 1));
        M.yards.push({ id: g.id(), ...yard, churchyard: true });

        const ch = g.mkB(x, y, 40, 20, a, 'church', 'stone', { hip: false, ht: 1.6, chim: false, tone: 1 });

        const ca = Math.cos(a);

        const sa = Math.sin(a);

        const parts: SPart[] = [
            { x: x - ca * 3, y: y - sa * 3, w: 34, h: 20, a, hip: false, rk: 'slate' },
            { x: x - ca * 24, y: y - sa * 24, w: 12, h: 12, a, hip: true, pyr: true, rk: 'slate', ht: 2.4 },
        ];

        for (const s of [1, -1]) {
            parts.push({
                x: x + ca * 4 + Math.cos(a + (s * Math.PI) / 2) * 7,
                y: y + sa * 4 + Math.sin(a + (s * Math.PI) / 2) * 7,
                w: 14,
                h: 14,
                a: a + (s * Math.PI) / 2,
                cut: true,
                hip: false,
                rk: 'slate',
            });
        }

        ch.pre = [];
        ch.parts = parts;
        ch.post = [{ t: 'apse', x: x + ca * 20, y: y + sa * 20, a, r: 8.5, rk: 'slate' }];
        M.houses.push(ch);

        for (let k = 0; k < 3; k++) {
            M.trees.push({
                id: g.id(),
                x: x + (R() - 0.5) * 60,
                y: y + (R() - 0.5) * 50,
                r: rr(8, 11),
                sp: pick(['oak', 'poplar'] as const),
                j: R(),
            });
        }

        return;
    }
}

export function placePond(g: GenCtx): void {
    const { M, rr, cx, cy } = g;

    for (let t = 0; t < 80; t++) {
        const a = rr(0, TAU);

        const d = rr(100, 230);

        const x = cx + Math.cos(a) * d;

        const y = cy + Math.sin(a) * d * 0.8;

        const r = rr(20, 32);

        const poly: Pt[] = [];

        for (let k = 0; k < 16; k++) {
            const aa = (k / 16) * TAU;

            const rad = r * (0.75 + 0.5 * g.N(Math.cos(aa) * 1.3 + x * 0.01, Math.sin(aa) * 1.3 + y * 0.01));

            poly.push([x + Math.cos(aa) * rad * 1.3, y + Math.sin(aa) * rad]);
        }

        if (!g.polyFree(poly, 3)) continue;

        g.markPoly(insetConvex(poly, -8) || poly);
        M.ponds.push(poly);
        break;
    }
}

export function placeWatermill(g: GenCtx): void {
    const { M, ri, R, cx, cy } = g;

    if (!M.river || R() >= 0.9) return;

    const P = M.river.pts;

    for (let tries = 0; tries < 60; tries++) {
        const i = ri(4, P.length - 6);

        const p = P[i];

        if (Math.hypot(p[0] - cx, p[1] - cy) > 330) continue;

        const q = P[i + 2];

        const a = Math.atan2(q[1] - p[1], q[0] - p[0]);

        const sd = R() < 0.5 ? 1 : -1;

        const nx = -Math.sin(a) * sd;

        const ny = Math.cos(a) * sd;

        const bx = p[0] + nx * (M.river.w / 2 + 16);

        const by = p[1] + ny * (M.river.w / 2 + 16);

        const mb = g.mkB(bx, by, 30, 19, a, 'house', 'shingle', { hip: false, ht: 1.3, chim: true });

        if (!g.polyFree(rectCorners(mb, 3), 3)) continue;

        g.markPoly(rectCorners(mb, 3));
        M.houses.push(mb);
        M.decor.push({ id: g.id(), t: 'wheel', x: p[0] + nx * (M.river.w / 2 - 5), y: p[1] + ny * (M.river.w / 2 - 5), a });
        break;
    }
}

/** A windmill on free ground, `min` to `max` from the centre */
export function windmillBetween(g: GenCtx, min: number, max: number): void {
    const { M, rr, cx, cy } = g;

    for (let t = 0; t < 60; t++) {
        const a = rr(0, TAU);

        const d = rr(min, max);

        const x = cx + Math.cos(a) * d;

        const y = cy + Math.sin(a) * d;

        if (g.blocked(x, y) || g.blocked(x + 14, y + 14) || g.blocked(x - 14, y - 14)) continue;

        g.markCircle(x, y, 16);
        M.decor.push({ id: g.id(), t: 'windmill', x, y, a: rr(0, TAU) });
        break;
    }
}

export function placeWindmill(g: GenCtx): void {
    if (g.M.river && g.R() >= 0.4) return;

    windmillBetween(g, 180, 380);
}
