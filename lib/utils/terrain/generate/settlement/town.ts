import { ROOFSETS } from '@/lib/constants/terrain/settlement';
import { placeAlong, placeFarmsteads, placeFields, roadPath } from '@/lib/utils/terrain/generate/settlement/along';
import type { GenCtx } from '@/lib/utils/terrain/generate/settlement/context';
import type { KindParams } from '@/lib/utils/terrain/generate/settlement/kinds';
import { marketHall, specialCastle, specialCathedral, specialDome } from '@/lib/utils/terrain/generate/settlement/specials';
import { parkTrees, rectFromPoly, splitLots } from '@/lib/utils/terrain/generate/settlement/wards';
import { bridgesFor } from '@/lib/utils/terrain/generate/settlement/water';
import { area, catmull, centroid, clipHalf, distPoly, insetConvex, pip, rectCorners } from '@/lib/utils/terrain/settlement/geometry';
import { partsOf } from '@/lib/utils/terrain/settlement/parts';
import type { Pt } from '@/types/terrain';

const TAU = Math.PI * 2;

interface Layout {
    wallPoly: Pt[];
    cells: Pt[][];
    ringOf: number[];
}

function layoutCells(g: GenCtx, k: KindParams): Layout {
    const { N, rr, cx, cy } = g;

    const Rw = g.Rw;

    const NW = g.isC ? 30 : 26;

    const wr = Array.from({ length: NW }, (_, i) => {
        const a = (i / NW) * TAU;

        return Rw * (0.9 + 0.2 * (N.fbm(Math.cos(a) * 0.9 + 7, Math.sin(a) * 0.9 + 7, 2) - 0.25) * 1.6);
    });

    const wr2 = wr.map((v, i) => (wr[(i + NW - 1) % NW] + v * 2 + wr[(i + 1) % NW]) / 4);

    const wallPoly: Pt[] = wr2.map((r, i) => {
        const a = (i / NW) * TAU;

        return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
    });

    const innerPoly: Pt[] = wr2.map((r, i) => {
        const a = (i / NW) * TAU;

        const r2 = r - (g.o.wall ? 16 : 4);

        return [cx + Math.cos(a) * r2, cy + Math.sin(a) * r2];
    });

    let sites: Pt[] = [[cx, cy]];

    const ringOf = [0];

    k.rings.forEach(([n, rf], ringIdx) => {
        const off = rr(0, TAU);

        for (let i = 0; i < n; i++) {
            const a = off + (i / n) * TAU + rr(-0.12, 0.12);

            const r = Rw * rf * rr(0.9, 1.06);

            sites.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
            ringOf.push(ringIdx + 1);
        }
    });

    const cellsFor = (s: Pt[]): Pt[][] =>
        s.map((si, i) => {
            let c = innerPoly;

            for (let j = 0; j < s.length && c.length > 2; j++) {
                if (j === i) continue;

                const sj = s[j];

                const nx = sj[0] - si[0];

                const ny = sj[1] - si[1];

                c = clipHalf(c, nx, ny, (nx * (si[0] + sj[0])) / 2 + (ny * (si[1] + sj[1])) / 2);
            }

            return c;
        });

    let cells = cellsFor(sites);

    for (let it = 0; it < 2; it++) {
        sites = sites.map((s, i) => (i === 0 || cells[i].length < 3 ? s : centroid(cells[i])));
        cells = cellsFor(sites);
    }

    return { wallPoly, cells, ringOf };
}

function layoutGates(g: GenCtx, k: KindParams, wallPoly: Pt[]): { gateIdx: number[]; outside: Pt[][] } {
    const { M, rr, ri, N, cx, cy, LL, isC } = g;

    const NW = wallPoly.length;

    const gateIdx: number[] = [];

    const g0 = ri(0, NW - 1);

    for (let i = 0; i < k.gates; i++) gateIdx.push((g0 + Math.round((i * NW) / k.gates) + ri(-1, 1) + NW) % NW);

    const outside: Pt[][] = [];

    gateIdx.forEach((gi, n) => {
        const gp = wallPoly[gi];

        const a0 = Math.atan2(gp[1] - cy, gp[0] - cx);

        const mid: Pt[] = [0.25, 0.5, 0.75].map((t) => {
            const px = cx + (gp[0] - cx) * t;

            const py = cy + (gp[1] - cy) * t;

            const nn = (N.fbm(px / 90 + n * 3, py / 90, 2) - 0.5) * (isC ? 90 : 70);

            return [px - Math.sin(a0) * nn, py + Math.cos(a0) * nn];
        });

        const nxs = catmull([[cx, cy], ...mid, gp], 6);

        const ext = roadPath(g, gp, a0 + rr(-0.15, 0.15), LL * 0.7, 0.7, rr(0, 40));

        M.roads.push({ id: g.id(), pts: nxs, w: isC ? 16 : 14, kind: 'street' });
        M.roads.push({ id: g.id(), pts: ext, w: 11, kind: 'dirt', outside: true });
        M.paths.push({ id: g.id(), pts: ext.slice(0, 22), w: 34, apron: true });
        M.gates.push({ id: g.id(), x: gp[0], y: gp[1], a: a0, path: nxs, ext });
        g.markLine(nxs, isC ? 18 : 15);
        g.markLine(ext, 12);
        outside.push(ext);
    });

    return { gateIdx, outside };
}

function buildWards(g: GenCtx, k: KindParams, { cells, ringOf }: Layout): void {
    const { M, R, rr, pick, isC } = g;

    const idxs = cells.map((_, i) => i).filter((i) => i > 0 && cells[i].length >= 3);

    const areaOf = (i: number) => Math.abs(area(cells[i]));

    const dry = (i: number) => {
        const cc = centroid(cells[i]);

        return (
            (!M.river || distPoly(M.river.pts, cc[0], cc[1]) > M.river.w / 2 + 45) &&
            M.roads.every((r) => r.kind !== 'street' || distPoly(r.pts, cc[0], cc[1]) > 55)
        );
    };

    const sortedR = idxs.filter((i) => ringOf[i] <= 2 && dry(i)).sort((a, b) => areaOf(b) - areaOf(a));

    const tempI = sortedR.length ? sortedR[Math.min(1, sortedR.length - 1)] : -1;

    const domeI = sortedR.find((i) => i !== tempI && ringOf[i] >= 1) ?? -1;

    const outer = idxs.filter((i) => ringOf[i] === k.rings.length && dry(i));

    const castleI = outer.slice().sort((a, b) => areaOf(b) - areaOf(a))[0];

    const c0 = insetConvex(cells[0], 8);

    if (c0) {
        M.plazas.push(c0);
        g.markPoly(c0);
        marketHall(g, c0);
    }

    const wardSet = isC ? 'city' : 'town';

    cells.forEach((cell, i) => {
        if (i === 0 || cell.length < 3) return;

        if (i === tempI) return specialCathedral(g, cell);

        if (i === castleI) return specialCastle(g, cell);

        if (i === domeI) return specialDome(g, cell);

        const ringN = ringOf[i];

        if (ringN >= 2 && R() < 0.08) {
            const p = insetConvex(cell, 5);

            if (p) {
                M.lots.push({ id: g.id(), poly: p, kind: 'park' });
                parkTrees(g, p);
            }

            return;
        }

        const inner = insetConvex(cell, ringN === 0 ? 9 : 4.5);

        if (!inner || Math.abs(area(inner)) < 260) return;

        const minA =
            (ringN <= 1 ? (isC ? 620 : 720) : ringN === 2 ? 460 : ringN === 3 ? 380 : 340) * k.minAScale;

        const wardRk = pick(ROOFSETS[wardSet]);

        const lotTone = rr(-0.08, 0.08);

        M.lots.push({ id: g.id(), poly: inner, kind: 'ward', tone: lotTone });

        for (const lp of splitLots(g, inner, minA)) {
            M.lots.push({ id: g.id(), poly: lp, kind: 'lot', tone: lotTone + rr(-0.05, 0.05) });

            if (R() < 0.05) continue;

            const ip = insetConvex(lp, 1.6);

            if (!ip) continue;

            const rc = rectFromPoly(g, ip);

            if (!rc) continue;

            if (rc.w < 10 || rc.h < 7.5) continue;

            rc.w = Math.min(rc.w, 54);
            rc.h = Math.min(rc.h, 32);

            const pts: Pt[] = [
                [rc.x, rc.y],
                ...rectCorners(rc, 0).map((q): Pt => [q[0] * 0.8 + rc.x * 0.2, q[1] * 0.8 + rc.y * 0.2]),
            ];

            if (pts.some((q) => g.blocked(q[0], q[1]))) continue;

            const rk = R() < 0.62 ? wardRk : pick(ROOFSETS[wardSet]);

            const b = g.mkB(rc.x, rc.y, rc.w, rc.h, rc.a, 'house', rk, { ht: ringN <= 1 ? 1.25 : 1 });

            g.addWings(b, R() < 0.5 ? 1 : -1, 0.38, (q) => q.every((p) => pip(ip, p[0], p[1])));

            if (b.w > 26 && b.h > 15 && R() < 0.3) b.dorm = 1;

            g.markPoly(rectCorners(rc, -1.5));

            for (const w of b.wings) g.markPoly(rectCorners(partsOf({ ...b, wings: [w] })[1], -1));

            M.houses.push(b);
        }
    });
}

function placeWindmill(g: GenCtx): void {
    const { M, rr, R, Rw } = g;

    if (R() >= 0.7) return;

    for (let t = 0; t < 60; t++) {
        const a = rr(0, TAU);

        const d = rr(Rw * 1.2, Rw * 1.8);

        const x = g.cx + Math.cos(a) * d;

        const y = g.cy + Math.sin(a) * d;

        if (g.blocked(x, y) || g.blocked(x + 14, y + 14) || g.blocked(x - 14, y - 14)) continue;

        g.markCircle(x, y, 16);
        M.decor.push({ id: g.id(), t: 'windmill', x, y, a: rr(0, TAU) });
        break;
    }
}

function riverBridges(g: GenCtx): void {
    const { M, Rw, cx, cy } = g;

    if (!M.river) return;

    const P = M.river.pts;

    let acc = 0;

    for (let i = 2; i < P.length - 2; i++) {
        acc += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);

        if (Math.hypot(P[i][0] - cx, P[i][1] - cy) > Rw * 0.9) continue;

        if (acc < 150) continue;

        acc = 0;

        if (M.bridges.some((b) => Math.hypot(b.x - P[i][0], b.y - P[i][1]) < 90)) continue;

        const a = Math.atan2(P[i + 1][1] - P[i - 1][1], P[i + 1][0] - P[i - 1][0]) + Math.PI / 2;

        M.bridges.push({ id: g.id(), x: P[i][0], y: P[i][1], a, w: 9, l: M.river.w + 22 });
    }
}

export function buildTown(g: GenCtx, k: KindParams): void {
    const { M, W, H, LL, Rw, isC, cx, cy } = g;

    const layout = layoutCells(g, k);

    const { wallPoly } = layout;

    M.cityPoly = wallPoly;
    M.wallPoly = wallPoly;

    const { gateIdx, outside } = layoutGates(g, k, wallPoly);

    M.gateIdx = gateIdx;

    buildWards(g, k, layout);

    const wardSet = isC ? 'city' : 'town';

    for (const ext of outside) {
        placeAlong(g, ext, {
            sp: [34, 60],
            off: [11, 16],
            size: [22, 32, 16, 22],
            yb: 14,
            prob: (x, y) => Math.max(0.1, 0.85 - (Math.hypot(x - cx, y - cy) - Rw) / 260),
            max: isC ? 10 : 7,
            filter: (x, y) => {
                const d = Math.hypot(x - cx, y - cy);

                return d > Rw * 1.06 && d < Rw * 1.9;
            },
            set: ROOFSETS[wardSet],
            hipP: 0.25,
            bigP: 0.1,
            barns: true,
            yards: true,
            wings: true,
            paths: false,
            sheds: true,
        });
    }

    const area0 = (W * H) / (1400 * 1000);

    placeFields(g, Math.round((isC ? 12 : 11) * area0 * 1.15), Rw * 1.1, Math.max(Rw * 1.9, LL * 0.55), wallPoly);
    placeFarmsteads(g, Math.round(3 * area0), Rw * 1.3, Math.max(Rw * 1.9, LL * 0.55), wallPoly);

    for (const r of M.roads) if (r.kind === 'street') bridgesFor(g, r.pts, r.w);

    riverBridges(g);
    placeWindmill(g);

    // specials are placed from unclipped cells, so on extreme aspects some centres fall off the map
    M.houses = M.houses.filter((b) => b.x >= 0 && b.x <= W && b.y >= 0 && b.y <= H);

    if (!M.houses.some((b) => b.id === M.hallId)) M.hallId = null;
}
