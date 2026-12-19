import type { GenCtx } from '@/lib/utils/terrain/generate/settlement/context';
import { parkTrees } from '@/lib/utils/terrain/generate/settlement/wards';
import { area, bbox, centroid, insetConvex, longestEdge, pip, rectCorners } from '@/lib/utils/terrain/settlement/geometry';
import type { Pt, RoofKind, SBuilding, SPart } from '@/types/terrain';

const edgeAngle = (p: Pt[]): number => {
    const ei = longestEdge(p);

    const A = p[ei];

    const B = p[(ei + 1) % p.length];

    return Math.atan2(B[1] - A[1], B[0] - A[0]);
};

export function marketHall(g: GenCtx, p: Pt[]): void {
    const c = centroid(p);

    const a = edgeAngle(p);

    const hw = g.isC ? 24 : 20;

    const hh = g.isC ? 10 : 9;

    const b = g.mkB(c[0], c[1], hw * 2, hh * 2, a, 'hall', 'terracotta', { hip: false, ht: 1.3, chim: false, tone: 1 });

    b.pillars = true;
    g.M.houses.push(b);
    g.M.hallId = b.id;
}

export function specialCathedral(g: GenCtx, cell: Pt[]): void {
    const { M, rr, pick } = g;

    const p = insetConvex(cell, 5);

    if (!p) return;

    M.lots.push({ id: g.id(), poly: p, kind: 'yard' });
    g.markPoly(p);

    const c = centroid(p);

    const a = edgeAngle(p);

    const ca = Math.cos(a);

    const sa = Math.sin(a);

    const sc = g.isC ? 1 : 0.85;

    const rk = pick(['slate', 'lead', 'slate'] as RoofKind[]);

    const NL = 78 * sc;

    const NH = 26 * sc;

    const b = g.mkB(c[0], c[1], NL, NH, a, 'cathedral', rk, { hip: false, ht: 1.8, chim: false, tone: 1 });

    const nave: SPart = { x: c[0] - ca * 6 * sc, y: c[1] - sa * 6 * sc, w: NL, h: NH, a, hip: false, rk };

    const trans: SPart[] = [1, -1].map((sd) => {
        const px = c[0] + ca * (NL * 0.08);

        const py = c[1] + sa * (NL * 0.08);

        const aa = a + (sd * Math.PI) / 2;

        const wl = NH / 2 + NL * 0.2;

        return { x: px + (Math.cos(aa) * wl) / 2, y: py + (Math.sin(aa) * wl) / 2, w: wl, h: NH * 0.82, a: aa, cut: true, hip: false, rk };
    });

    const tower: SPart = {
        x: c[0] - ca * (NL / 2 + 6 * sc) + ca * (-6 * sc),
        y: c[1] - sa * (NL / 2 + 6 * sc) + sa * (-6 * sc),
        w: 19 * sc,
        h: 19 * sc,
        a,
        hip: true,
        pyr: true,
        rk: 'lead',
        ht: 3,
    };

    b.parts = [nave, ...trans, tower];
    b.post = [
        { t: 'apse', x: c[0] - ca * 6 * sc + (ca * NL) / 2, y: c[1] - sa * 6 * sc + (sa * NL) / 2, a, r: NH / 2, rk },
        { t: 'cone', x: tower.x + Math.cos(a + 2.4) * 10 * sc, y: tower.y + Math.sin(a + 2.4) * 10 * sc, r: 4.5 * sc, rk: 'slate' },
    ];
    b.pre = [];

    for (const sd of [1, -1]) {
        for (let k = -3; k <= 3; k++) {
            if (k === 0) continue;

            b.pre.push({
                t: 'butt',
                x: nave.x + ca * k * NL * 0.12 - Math.sin(a) * sd * (NH / 2 + 1.5),
                y: nave.y + sa * k * NL * 0.12 + Math.cos(a) * sd * (NH / 2 + 1.5),
                a,
                w: 3.4,
                h: 5,
            });
        }
    }

    M.houses.push(b);

    for (let k = 0; k < 12; k++) {
        const q = [rr(-1, 1), rr(-1, 1)];

        const x = c[0] + q[0] * 60;

        const y = c[1] + q[1] * 50;

        if (!pip(p, x, y)) continue;

        if (Math.hypot(q[0] * 60, q[1] * 50) < 48) continue;

        M.decor.push({ id: g.id(), t: 'grave', x, y, a: rr(-0.2, 0.2) });
    }

    parkTrees(g, p, Math.max(4, Math.floor(Math.abs(area(p)) / 900)));
    M.trees = M.trees.filter((t) => !(Math.hypot(t.x - c[0], t.y - c[1]) < 50));
}

export function specialDome(g: GenCtx, cell: Pt[]): void {
    const { M } = g;

    const p = insetConvex(cell, 6);

    if (!p) return;

    M.lots.push({ id: g.id(), poly: p, kind: 'yard' });
    g.markPoly(p);

    const c = centroid(p);

    const b = g.mkB(c[0], c[1], 36, 36, 0, 'dome', 'lead', { ht: 2 });

    b.r = 17;
    M.houses.push(b);
    parkTrees(g, p, Math.max(3, Math.floor(Math.abs(area(p)) / 1200)));
    M.trees = M.trees.filter((t) => Math.hypot(t.x - c[0], t.y - c[1]) > 26);
}

export function specialCastle(g: GenCtx, cell: Pt[]): void {
    const { M, rr, R, pick } = g;

    const p = insetConvex(cell, 7);

    if (!p) return;

    M.lots.push({ id: g.id(), poly: p, kind: 'bailey' });
    g.markPoly(p);

    const c = centroid(p);

    const a = edgeAngle(p);

    M.castle = { poly: p, c };

    for (const q of p) M.towers.push({ id: g.id(), x: q[0], y: q[1], r: 9, roof: 'slate', castle: true, cone: true });

    M.houses.push(g.mkB(c[0], c[1], 54, 38, a, 'keep', 'slate', { hip: true, ht: 2.4, chim: false, tone: 0.95 }));

    const ip = insetConvex(p, 10) || p;

    let n = 0;

    for (let t = 0; t < 90 && n < 5; t++) {
        const [x0, y0, x1, y1] = bbox(ip);

        const x = rr(x0, x1);

        const y = rr(y0, y1);

        const b: SBuilding = g.mkB(x, y, rr(16, 24), rr(11, 15), a + (R() < 0.5 ? 0 : Math.PI / 2), 'house', pick(['slate', 'shingle'] as RoofKind[]), {
            hip: false,
        });

        if (rectCorners(b, 2).some((q) => !pip(ip, q[0], q[1]))) continue;

        if (Math.hypot(x - c[0], y - c[1]) < 44) continue;

        if (M.houses.some((h) => Math.hypot(h.x - x, h.y - y) < (h.w + b.w) * 0.5 + 3)) continue;

        M.houses.push(b);
        n++;
    }
}
