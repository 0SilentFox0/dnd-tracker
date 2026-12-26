import { type PaintCtx, polyPath, smPath, strokeLine, TAU } from '@/lib/utils/canvas/terrain/settlement/style';
import { centroid } from '@/lib/utils/terrain/settlement/geometry';
import { itemRnd } from '@/lib/utils/terrain/settlement/rng';
import type { CoastFns } from '@/lib/utils/terrain/settlement/scene';
import type { Pt, Settlement, SPathLine, SRoad } from '@/types/maps/terrain';

const dot = (c: CanvasRenderingContext2D, x: number, y: number, r: number, col: string) => {
    c.fillStyle = col;
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fill();
};

export function drawRoad(p: PaintCtx, r: SRoad, rnd: () => number): void {
    const { c, st, S } = p;

    const P = r.pts;

    if (r.kind === 'dirt') {
        if (st === 'c') {
            strokeLine(c, P, r.w + 10, S.dirt[0], 1);
            strokeLine(c, P, r.w + 3, S.dirt[1], 0.9);
            strokeLine(c, P, r.w, S.dirt[2]);
            strokeLine(c, P, r.w * 0.4, S.dirt[3], 0.7);
            strokeLine(c, P, r.w * 0.2, 'rgba(120,95,55,.35)', 1, 'butt', [14, 9]);

            for (let i = 0; i < P.length; i += 2) {
                const q = P[i];

                for (let k = 0; k < 2; k++) {
                    const col = rnd() < 0.5 ? 'rgba(110,85,50,.5)' : 'rgba(240,225,180,.6)';

                    dot(c, q[0] + (rnd() - 0.5) * r.w, q[1] + (rnd() - 0.5) * r.w, 0.6 + rnd() * 0.9, col);
                }
            }
        } else {
            strokeLine(c, P, r.w + 2, S.ink, 1, 'round', [10, 5]);
            strokeLine(c, P, r.w - 1.5, S.dirt[2], 1);

            for (let i = 0; i < P.length; i += 3) {
                const q = P[i];

                dot(c, q[0] + (rnd() - 0.5) * r.w * 0.8, q[1] + (rnd() - 0.5) * r.w * 0.8, 0.7, 'rgba(69,48,26,.55)');
            }
        }

        return;
    }

    if (st === 'c') {
        strokeLine(c, P, r.w + 4, S.street[0], 0.85);
        strokeLine(c, P, r.w, S.street[1]);
        strokeLine(c, P, r.w - 3, 'rgba(80,68,48,.28)', 1, 'butt', [3, 3]);
        strokeLine(c, P, r.w - 8, 'rgba(240,230,200,.3)', 1, 'butt', [2, 5]);
        strokeLine(c, P, r.w * 0.28, 'rgba(230,220,190,.35)');
    } else {
        strokeLine(c, P, r.w + 2.5, S.ink, 1);
        strokeLine(c, P, r.w, S.street[1]);
        strokeLine(c, P, r.w - 5, 'rgba(69,48,26,.35)', 1, 'butt', [1.5, 4]);
    }
}

export function drawPaths(p: PaintCtx, M: Settlement): void {
    const { c, st } = p;

    for (const pl of M.paths as SPathLine[]) {
        const rnd = itemRnd(M, 'path', pl.id);

        if (st === 'c') {
            if (pl.apron) {
                strokeLine(c, pl.pts, pl.w, 'rgba(140,110,66,.16)');
                strokeLine(c, pl.pts, pl.w * 0.62, 'rgba(150,118,70,.22)');

                for (let i = 0; i < pl.pts.length * 4; i++) {
                    const q = pl.pts[Math.floor(rnd() * pl.pts.length)];

                    const col = rnd() < 0.5 ? 'rgba(110,85,50,.35)' : 'rgba(220,200,150,.35)';

                    dot(c, q[0] + (rnd() - 0.5) * pl.w * 0.9, q[1] + (rnd() - 0.5) * pl.w * 0.9, 0.7 + rnd(), col);
                }
            } else {
                strokeLine(c, pl.pts, pl.w + 2, 'rgba(140,110,66,.25)');
                strokeLine(c, pl.pts, pl.w, 'rgba(190,160,105,.7)');
            }

            continue;
        }

        if (!pl.apron) {
            strokeLine(c, pl.pts, pl.w, p.S.ink, 0.6, 'round', [2, 3]);
            continue;
        }

        for (let i = 0; i < pl.pts.length * 3; i++) {
            const q = pl.pts[Math.floor(rnd() * pl.pts.length)];

            c.fillStyle = 'rgba(69,48,26,.5)';
            c.fillRect(q[0] + (rnd() - 0.5) * pl.w, q[1] + (rnd() - 0.5) * pl.w, 1.2, 1.2);
        }
    }
}

export function waterShapes(c: CanvasRenderingContext2D, M: Settlement, cf: CoastFns | null, col: string): void {
    c.fillStyle = col;
    c.strokeStyle = col;

    if (M.river) strokeLine(c, M.river.pts, M.river.w, col);

    if (M.coast && cf) {
        const co = M.coast;

        const poly = co.pts.concat([cf.toWorld(co.len + 60, -400), cf.toWorld(-60, -400)]);

        polyPath(c, poly);
        c.fill();
    }

    for (const pd of M.ponds) {
        smPath(c, pd);
        c.fill();
    }
}

export function bankPass(p: PaintCtx, M: Settlement): void {
    const { c, st, S } = p;

    const scaled = (poly: Pt[], k: number): Pt[] => {
        const cen = centroid(poly);

        return poly.map((q): Pt => [cen[0] + (q[0] - cen[0]) * k, cen[1] + (q[1] - cen[1]) * k]);
    };

    if (st === 'c') {
        if (M.river) {
            const P = M.river.pts;

            const w = M.river.w;

            strokeLine(c, P, w + 22, 'rgba(207,190,140,.45)');
            strokeLine(c, P, w + 14, 'rgba(214,198,150,.9)');
            strokeLine(c, P, w + 6, 'rgba(120,98,58,.7)');
        }

        if (M.coast) {
            const P = M.coast.pts;

            strokeLine(c, P, 70, 'rgba(222,205,150,.35)');
            strokeLine(c, P, 44, 'rgba(226,210,158,.75)');
            strokeLine(c, P, 26, 'rgba(236,222,170,.95)');
            strokeLine(c, P, 10, 'rgba(130,108,66,.7)');
        }

        for (const pd of M.ponds) {
            smPath(c, scaled(pd, 1.3));
            c.fillStyle = 'rgba(214,198,150,.85)';
            c.fill();
            smPath(c, scaled(pd, 1.08));
            c.fillStyle = 'rgba(120,98,58,.7)';
            c.fill();
        }

        return;
    }

    if (M.river) strokeLine(c, M.river.pts, M.river.w + 3.4, S.ink);

    if (M.coast) strokeLine(c, M.coast.pts, 3.4, S.ink);

    for (const pd of M.ponds) {
        smPath(c, scaled(pd, 1.03));
        c.fillStyle = S.ink;
        c.fill();
    }
}

export function cutWater(c: CanvasRenderingContext2D, M: Settlement, cf: CoastFns | null): void {
    c.save();
    c.globalCompositeOperation = 'destination-out';
    waterShapes(c, M, cf, '#000');
    c.restore();
}
