import { ROOFSETS } from '@/lib/constants/terrain/settlement';
import { clamp } from '@/lib/utils/common/clamp';
import { placeAlong, placeFarmsteads, placeFields, roadPath } from '@/lib/utils/terrain/generate/settlement/along';
import type { GenCtx } from '@/lib/utils/terrain/generate/settlement/context';
import type { KindParams } from '@/lib/utils/terrain/generate/settlement/kinds';
import { bridgesFor } from '@/lib/utils/terrain/generate/settlement/water';
import { insetConvex, nearestIdx, rectCorners } from '@/lib/utils/terrain/settlement/geometry';
import type { Pt, SPart } from '@/types/terrain';

const TAU = Math.PI * 2;

const L2 = (g: GenCtx, v: number) => Math.max(v, Math.min(g.W, g.H) * 0.42);

function placeChurch(g: GenCtx, hubs: Pt[], main: Pt[]): void {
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

export function buildVillage(g: GenCtx, kp: KindParams): void {
    const { M, rr, ri, R, cx, cy, LL } = g;

    const hubs: Pt[] = [];

    const th = rr(0, TAU);

    const f = roadPath(g, [cx, cy], th, LL * 0.6, 0.9, rr(0, 40));

    const b = roadPath(g, [cx, cy], th + Math.PI, LL * 0.6, 0.9, rr(0, 40));

    const main = b.slice().reverse().concat(f.slice(1));

    M.roads.push({ id: g.id(), pts: main, w: 15, kind: 'dirt' });
    g.markLine(main, 15);
    hubs.push([cx, cy]);

    const branches: Pt[][] = [];

    const nb = ri(kp.branches[0], kp.branches[1]);

    for (let k = 0; k < nb; k++) {
        const idx = Math.floor(main.length * (0.2 + (0.6 * (k + R() * 0.7)) / nb));

        const p = main[idx];

        const q = main[Math.min(main.length - 1, idx + 2)];

        const t = Math.atan2(q[1] - p[1], q[0] - p[0]);

        const dir = t + (k % 2 ? 1 : -1) * (Math.PI / 2 + rr(-0.45, 0.45));

        const path = roadPath(g, p, dir, rr(160, 340), 1.2, rr(0, 40));

        if (path.length > 8) {
            branches.push(path);
            M.roads.push({ id: g.id(), pts: path, w: 11, kind: 'dirt' });
            g.markLine(path, 11);

            if (Math.hypot(p[0] - cx, p[1] - cy) < 360) hubs.push([p[0], p[1]]);
        }
    }

    for (const br of branches.slice()) {
        if (R() < 0.55 && br.length > 16) {
            const i = Math.floor(br.length * rr(0.4, 0.7));

            const p = br[i];

            const q = br[i + 1];

            const t = Math.atan2(q[1] - p[1], q[0] - p[0]);

            const path = roadPath(g, p, t + (R() < 0.5 ? 1 : -1) * (Math.PI / 2 + rr(-0.3, 0.3)), rr(70, 140), 1.4, rr(0, 40));

            if (path.length > 6) {
                branches.push(path);
                M.roads.push({ id: g.id(), pts: path, w: 8, kind: 'dirt' });
                g.markLine(path, 8);
            }
        }
    }

    const g0 = hubs[0];

    g.markCircle(g0[0], g0[1], 27);
    M.greens.push({ id: g.id(), x: g0[0], y: g0[1], r: 25 });
    M.decor.push({ id: g.id(), t: 'well', x: g0[0], y: g0[1] });

    if (hubs.length > 2) {
        const g1 = hubs[2];

        if (!g.blocked(g1[0] + 22, g1[1] + 22)) {
            g.markCircle(g1[0] + 25, g1[1] + 25, 15);
            M.greens.push({ id: g.id(), x: g1[0] + 25, y: g1[1] + 25, r: 13 });
        }
    }

    const roadsAll = [main, ...branches];

    if (kp.churchP >= 1 || R() < kp.churchP) placeChurch(g, hubs, main);

    const dHub = (x: number, y: number) => {
        let m = 1e9;

        for (const h of hubs) m = Math.min(m, Math.hypot(x - h[0], y - h[1]));

        return m;
    };

    let total = 0;

    for (const path of roadsAll) {
        total += placeAlong(g, path, {
            sp: [19, 29],
            off: [10, 14],
            size: [26, 38, 17, 24],
            yb: 12,
            prob: (x, y) => clamp(1.55 - dHub(x, y) / 170, 0.28, 1),
            max: kp.houseCap - total,
            filter: (x, y) => Math.hypot(x - cx, y - cy) < 470,
            set: ROOFSETS.village,
            hipP: 0.18,
            bigP: 0.1,
            barns: true,
            yards: true,
            wings: true,
            paths: true,
            sheds: true,
        });
    }

    for (const path of roadsAll.slice(0, 3)) {
        total += placeAlong(g, path, {
            sp: [34, 50],
            off: [48, 58],
            size: [20, 28, 14, 19],
            yb: 8,
            prob: (x, y) => Math.max(0.1, 0.9 - dHub(x, y) / 200),
            max: kp.rearCap - total,
            filter: (x, y) => Math.hypot(x - cx, y - cy) < 380,
            set: ROOFSETS.village,
            hipP: 0.1,
            bigP: 0.05,
            barns: false,
            yards: true,
            wings: false,
            paths: false,
            sheds: false,
        });
    }

    placeFields(g, ri(kp.fields[0], kp.fields[1]), 200, L2(g, 520), null);
    placeFarmsteads(g, ri(kp.farmsteads[0], kp.farmsteads[1]), 330, 560, null);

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

    for (const path of roadsAll) bridgesFor(g, path, 13);

    if (M.river && R() < 0.9) {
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

    if (!M.river || R() < 0.4) {
        for (let t = 0; t < 60; t++) {
            const a = rr(0, TAU);

            const d = rr(180, 380);

            const x = cx + Math.cos(a) * d;

            const y = cy + Math.sin(a) * d;

            if (g.blocked(x, y) || g.blocked(x + 14, y + 14) || g.blocked(x - 14, y - 14)) continue;

            g.markCircle(x, y, 16);
            M.decor.push({ id: g.id(), t: 'windmill', x, y, a: rr(0, TAU) });
            break;
        }
    }

}
