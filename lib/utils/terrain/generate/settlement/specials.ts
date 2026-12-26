import type { GenCtx } from '@/lib/utils/terrain/generate/settlement/context';
import { parkTrees } from '@/lib/utils/terrain/generate/settlement/wards';
import { cathedralShape } from '@/lib/utils/terrain/settlement/cathedral-shape';
import {
    area,
    bbox,
    centroid,
    insetConvex,
    longestEdge,
    pip,
    rectCorners,
} from '@/lib/utils/terrain/settlement/geometry';
import type { Pt, RoofKind, SBuilding } from '@/types/maps/terrain';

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

    const b = g.mkB(c[0], c[1], hw * 2, hh * 2, a, 'hall', 'terracotta', {
        hip: false,
        ht: 1.3,
        chim: false,
        tone: 1,
    });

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

    const sc = g.isC ? 1 : 0.85;

    const rk = pick(['slate', 'lead', 'slate'] as RoofKind[]);

    const NL = 78 * sc;

    const NH = 26 * sc;

    const b = g.mkB(c[0], c[1], NL, NH, a, 'cathedral', rk, {
        hip: false,
        ht: 1.8,
        chim: false,
        tone: 1,
    });

    Object.assign(b, cathedralShape(c[0], c[1], a, sc, rk));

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

    for (const q of p)
        M.towers.push({
            id: g.id(),
            x: q[0],
            y: q[1],
            r: 9,
            roof: 'slate',
            castle: true,
            cone: true,
        });

    M.houses.push(
        g.mkB(c[0], c[1], 54, 38, a, 'keep', 'slate', {
            hip: true,
            ht: 2.4,
            chim: false,
            tone: 0.95,
        })
    );

    const ip = insetConvex(p, 10) || p;

    let n = 0;

    for (let t = 0; t < 90 && n < 5; t++) {
        const [x0, y0, x1, y1] = bbox(ip);

        const x = rr(x0, x1);

        const y = rr(y0, y1);

        const b: SBuilding = g.mkB(
            x,
            y,
            rr(16, 24),
            rr(11, 15),
            a + (R() < 0.5 ? 0 : Math.PI / 2),
            'house',
            pick(['slate', 'shingle'] as RoofKind[]),
            {
                hip: false,
            }
        );

        if (rectCorners(b, 2).some((q) => !pip(ip, q[0], q[1]))) continue;

        if (Math.hypot(x - c[0], y - c[1]) < 44) continue;

        if (
            M.houses.some(
                (h) => Math.hypot(h.x - x, h.y - y) < (h.w + b.w) * 0.5 + 3
            )
        )
            continue;

        M.houses.push(b);
        n++;
    }
}
