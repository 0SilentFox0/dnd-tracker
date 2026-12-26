import { ROOFSETS } from '@/lib/constants/terrain/settlement';
import type { GenCtx } from '@/lib/utils/terrain/generate/settlement/context';
import { centroid, insetConvex, pip, rectCorners } from '@/lib/utils/terrain/settlement/geometry';
import type { Pt, RoofKind, SField } from '@/types/maps/terrain';

const TAU = Math.PI * 2;

export interface AlongOpts {
    sp: [number, number];
    off: [number, number];
    size: [number, number, number, number];
    yb: number;
    prob: (x: number, y: number) => number;
    max: number;
    filter: (x: number, y: number) => boolean;
    set: readonly RoofKind[];
    hipP: number;
    bigP?: number;
    barns: boolean;
    yards: boolean;
    wings: boolean;
    paths: boolean;
    sheds: boolean;
}

export function roadPath(g: GenCtx, p0: Pt, ang: number, len: number, bend: number, seedOff: number, step = 8): Pt[] {
    const pts: Pt[] = [[p0[0], p0[1]]];

    let x = p0[0];

    let y = p0[1];

    for (let s = 0; s < len; s += step) {
        const h = ang + bend * (g.N.fbm(s / 150 + seedOff, seedOff * 0.37 + 2.2, 2) - 0.5) * 2;

        x += Math.cos(h) * step;
        y += Math.sin(h) * step;

        if (x < -20 || y < -20 || x > g.W + 20 || y > g.H + 20) break;

        pts.push([x, y]);
    }

    return pts;
}

export function placeAlong(g: GenCtx, path: Pt[], op: AlongOpts): number {
    const { R, rr, pick, M } = g;

    let acc = 0;

    let next = rr(op.sp[0], op.sp[1]);

    let cnt = 0;

    for (let i = 1; i < path.length; i++) {
        const a = path[i - 1];

        const b = path[i];

        acc += Math.hypot(b[0] - a[0], b[1] - a[1]);

        if (acc < next) continue;

        acc = 0;
        next = rr(op.sp[0], op.sp[1]);

        const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);

        for (const sd of R() < 0.5 ? [1, -1] : [-1, 1]) {
            if (cnt >= op.max) return cnt;

            if (!op.filter(b[0], b[1])) continue;

            if (R() > op.prob(b[0], b[1])) continue;

            const d = rr(op.off[0], op.off[1]);

            const nx = -Math.sin(ang) * sd;

            const ny = Math.cos(ang) * sd;

            const big = R() < (op.bigP || 0.1);

            const w = rr(op.size[0], op.size[1]) * (big ? 1.25 : 1);

            const h = rr(op.size[2], op.size[3]) * (big ? 1.15 : 1);

            const ja = ang + rr(-0.14, 0.14);

            const bx = b[0] + nx * (d + h / 2 + 2);

            const by = b[1] + ny * (d + h / 2 + 2);

            const kind = big && op.barns ? 'barn' : 'house';

            const house = g.mkB(bx, by, w, h, ja, kind, kind === 'barn' ? 'shingle' : pick(op.set), { hip: R() < op.hipP });

            if (kind === 'barn') {
                house.tone = 0.8;
                house.chim = false;
            }

            const yard = {
                x: b[0] + nx * (d + (h + op.yb) / 2 - 1),
                y: b[1] + ny * (d + (h + op.yb) / 2 - 1),
                w: w + op.yb - 4,
                h: h + op.yb,
                a: ja,
            };

            if (g.inWater(house.x, house.y, 10)) continue;

            const yp = rectCorners(yard);

            if (!g.polyFree(yp, 3)) continue;

            if (op.wings) {
                g.addWings(house, sd as 1 | -1, 0.5, (q) =>
                    q.every((p) => !g.blocked(p[0], p[1]) || pip(rectCorners(yard, 1), p[0], p[1]))
                );
            }

            g.markPoly(rectCorners(yard, 1));
            M.houses.push(house);

            if (op.yards) M.yards.push({ id: g.id(), ...yard });

            if (op.paths) {
                M.paths.push({
                    id: g.id(),
                    pts: [
                        [b[0], b[1]],
                        [bx, by],
                    ],
                    w: 3.6,
                });
            }

            if (op.sheds && R() < 0.55) {
                const sx = yard.x + Math.cos(ja) * (w * 0.3) + nx * (h * 0.55);

                const sy = yard.y + Math.sin(ja) * (w * 0.3) + ny * (h * 0.55);

                M.houses.push(
                    g.mkB(sx, sy, rr(7, 11), rr(6, 8), ja, 'shed', pick(['shingle', 'thatch'] as const), {
                        hip: false,
                        chim: false,
                        ht: 0.7,
                    })
                );
            }

            cnt++;
        }
    }

    return cnt;
}

function fieldQuad(g: GenCtx, x: number, y: number, hw: number, hh: number, a: number): Pt[] {
    const ca = Math.cos(a);

    const sa = Math.sin(a);

    return (
        [
            [-hw, -hh],
            [hw, -hh],
            [hw, hh],
            [-hw, hh],
        ] as Pt[]
    ).map(([u, v]) => [x + u * ca - v * sa + g.rr(-7, 7), y + u * sa + v * ca + g.rr(-7, 7)] as Pt);
}

export function placeFields(g: GenCtx, count: number, rmin: number, rmax: number, avoidPoly: Pt[] | null): void {
    const { rr, pick, R, N, M } = g;

    let tries = 0;

    let placed = 0;

    while (placed < count && tries < count * 70) {
        tries++;

        const ang = rr(0, TAU);

        const dist = rr(rmin, rmax);

        const x = g.cx + Math.cos(ang) * dist * 1.25;

        const y = g.cy + Math.sin(ang) * dist;

        if (x < 30 || y < 30 || x > g.W - 30 || y > g.H - 30) continue;

        if (avoidPoly && pip(avoidPoly, x, y)) continue;

        const a = N.fbm(x / 380 + 5, y / 380, 2) * Math.PI * 2;

        const q = fieldQuad(g, x, y, rr(48, 92), rr(34, 60), a);

        if (avoidPoly && q.some((p) => pip(avoidPoly, p[0], p[1]))) continue;

        if (!g.polyFree(q, 5)) continue;

        g.markPoly(q);

        const kind = pick<SField['kind']>(['plough', 'wheat', 'wheat', 'green', 'green', 'flax', 'orchard']);

        const f: SField = { id: g.id(), poly: q, a: a + rr(-0.08, 0.08), kind, hay: kind === 'wheat' && R() < 0.6 };

        M.fields.push(f);

        if (kind === 'orchard') {
            const ca = Math.cos(f.a);

            const sa = Math.sin(f.a);

            const c0 = centroid(q);

            const ip = insetConvex(q, 8) || q;

            for (let u = -110; u <= 110; u += 15) {
                for (let v = -80; v <= 80; v += 15) {
                    const px = c0[0] + u * ca - v * sa;

                    const py = c0[1] + u * sa + v * ca;

                    if (pip(ip, px, py)) M.trees.push({ id: g.id(), x: px, y: py, r: rr(5.5, 7), sp: 'fruit', j: R() });
                }
            }
        }

        placed++;
    }
}

export function placeFarmsteads(g: GenCtx, n: number, rmin: number, rmax: number, avoidPoly: Pt[] | null): void {
    const { rr, pick, R, M } = g;

    let placed = 0;

    let tries = 0;

    while (placed < n && tries < n * 60) {
        tries++;

        const ang = rr(0, TAU);

        const dist = rr(rmin, rmax);

        const x = g.cx + Math.cos(ang) * dist * 1.2;

        const y = g.cy + Math.sin(ang) * dist;

        if (x < 60 || y < 60 || x > g.W - 60 || y > g.H - 60) continue;

        if (avoidPoly && pip(avoidPoly, x, y)) continue;

        const a = rr(0, TAU);

        const yard = { x, y, w: 70, h: 54, a };

        const yp = rectCorners(yard);

        if (avoidPoly && yp.some((p) => pip(avoidPoly, p[0], p[1]))) continue;

        if (!g.polyFree(yp, 4)) continue;

        g.markPoly(rectCorners(yard, 2));
        M.yards.push({ id: g.id(), ...yard });

        const ca = Math.cos(a);

        const sa = Math.sin(a);

        const L = (u: number, v: number): Pt => [x + u * ca - v * sa, y + u * sa + v * ca];

        const h1 = L(-15, -10);

        const h2 = L(15, 10);

        const farm = g.mkB(h1[0], h1[1], rr(26, 32), rr(16, 19), a, 'house', pick(ROOFSETS.village), { hip: false });

        g.addWings(farm, 1, 0.9, null);
        M.houses.push(farm);
        M.houses.push(g.mkB(h2[0], h2[1], rr(26, 30), rr(16, 18), a + (R() < 0.5 ? 0 : Math.PI / 2), 'barn', 'shingle', { hip: false, tone: 0.8, chim: false }));

        const s3 = L(18, -14);

        M.houses.push(g.mkB(s3[0], s3[1], 9, 7, a, 'shed', 'thatch', { hip: false, chim: false, ht: 0.7 }));

        const hs = L(-24, 16);

        M.decor.push({ id: g.id(), t: 'hay', x: hs[0], y: hs[1] });
        placed++;
    }
}
