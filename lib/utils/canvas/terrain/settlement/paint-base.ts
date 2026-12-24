import { inArea, itemsIn } from '@/lib/utils/canvas/terrain/settlement/bounds';
import { drawFields, drawFountain, drawYard } from '@/lib/utils/canvas/terrain/settlement/ground';
import { groundLayer } from '@/lib/utils/canvas/terrain/settlement/ground-cover';
import { paintedCobble, paintedFields, paintedGround, paintedRuts } from '@/lib/utils/canvas/terrain/settlement/painted/ground-style';
import { bankPass, cutWater, drawPaths, drawRoad } from '@/lib/utils/canvas/terrain/settlement/roads';
import { hash2, hsl, type PaintCtx, polyPath, TAU } from '@/lib/utils/canvas/terrain/settlement/style';
import { bbox, centroid } from '@/lib/utils/terrain/settlement/geometry';
import { hashSeed, itemRnd, makeNoise, mulberry32 } from '@/lib/utils/terrain/settlement/rng';
import { coastFns } from '@/lib/utils/terrain/settlement/scene';
import type { Settlement, StampLook } from '@/types/terrain';

export interface PaintBaseOpts {
    ground?: (c: CanvasRenderingContext2D) => void;
    /** Runs after the model water is cut, to clear painted water too. */
    cut?: (c: CanvasRenderingContext2D) => void;
    /** Painted look: richer grass, ruts, cobbles and stronger field rows (colour style only). */
    look?: StampLook;
}

const hasWater = (s: Settlement) => !!(s.river || s.coast || s.ponds.length);

function paintLots(p: PaintCtx, s: Settlement): void {
    const { c, st, S } = p;

    for (const l of s.lots) {
        polyPath(c, l.poly);

        if (l.kind === 'ward') {
            c.fillStyle = st === 'c' ? '#a99f7c' : S.lot;
            c.fill();
        } else if (l.kind === 'lot') {
            const tone = l.tone ?? 0;

            c.fillStyle = st === 'c' ? hsl(72 + tone * 60, 24, 52 + tone * 30) : S.lot;
            c.fill();

            if (st === 'c') {
                const hh = hash2(l.poly[0][0], l.poly[0][1]);

                c.save();
                polyPath(c, l.poly);
                c.clip();

                const [bx0, by0, bx1, by1] = bbox(l.poly);

                if (hh < 0.3) {
                    c.fillStyle = 'rgba(110,140,60,.35)';
                    c.fillRect(bx0, by0, bx1 - bx0, by1 - by0);
                } else if (hh < 0.5) {
                    c.strokeStyle = 'rgba(70,50,25,.35)';
                    c.lineWidth = 1.1;

                    for (let y = by0 + 2; y < by1; y += 3.2) {
                        c.beginPath();
                        c.moveTo(bx0, y);
                        c.lineTo(bx1, y);
                        c.stroke();
                    }
                } else if (hh < 0.62) {
                    c.fillStyle = 'rgba(150,125,85,.45)';
                    c.fillRect(bx0, by0, bx1 - bx0, by1 - by0);
                }

                c.restore();
            }

            c.strokeStyle = st === 'c' ? 'rgba(60,48,24,.45)' : S.ink;
            c.lineWidth = 0.8;
            c.globalAlpha = st === 'c' ? 1 : 0.6;
            c.stroke();
            c.globalAlpha = 1;
        } else if (l.kind === 'park' || l.kind === 'yard') {
            c.fillStyle = S.lawn;
            c.fill();
            c.strokeStyle = st === 'c' ? '#53703a' : S.ink;
            c.lineWidth = 1.2;
            c.stroke();
        } else if (l.kind === 'bailey') {
            c.fillStyle = S.bailey;
            c.fill();
        }
    }
}

function paintPlazas(p: PaintCtx, s: Settlement): void {
    const { c, st, S } = p;

    for (const pl of s.plazas) {
        polyPath(c, pl);
        c.fillStyle = S.plaza;
        c.fill();

        if (st === 'c') {
            c.save();
            c.clip();

            const rnd = itemRnd(s, 'plaza', pl[0].join());

            const [x0, y0, x1, y1] = bbox(pl);

            for (let i = 0; i < 2200; i++) {
                const dark = rnd() < 0.5;

                const x = x0 + rnd() * (x1 - x0);

                const y = y0 + rnd() * (y1 - y0);

                if (!inArea(p.area, x, y, 4)) continue;

                c.fillStyle = dark ? 'rgba(80,68,48,.2)' : 'rgba(255,250,230,.3)';
                c.fillRect(x, y, 2.4, 1.8);
            }

            c.restore();
        }

        c.strokeStyle = st === 'c' ? '#5f523e' : S.ink;
        c.lineWidth = 1.6;
        polyPath(c, pl);
        c.stroke();
    }
}

function paintCity(p: PaintCtx, s: Settlement, painted: boolean): void {
    const { c, st, S } = p;

    if (!s.cityPoly) return;

    c.save();
    polyPath(c, s.cityPoly);
    c.fillStyle = S.cityBase;
    c.fill();

    if (st === 'c') {
        c.clip();

        const rnd = itemRnd(s, 'city', 0);

        const [x0, y0, x1, y1] = bbox(s.cityPoly);

        for (let i = 0; i < 9000; i++) {
            const x = x0 + rnd() * (x1 - x0);

            const y = y0 + rnd() * (y1 - y0);

            const dark = rnd() < 0.5;

            const w = 2 + rnd() * 1.5;

            const h = 1.4 + rnd();

            if (!inArea(p.area, x, y, 5)) continue;

            c.fillStyle = dark ? 'rgba(60,48,30,.16)' : 'rgba(240,230,200,.2)';
            c.fillRect(x, y, w, h);
        }

        if (painted) paintedCobble(p, s);
    }

    c.restore();
}

/** What lies on the ground takes its dots from a stream of its own, so that they stay when a neighbour goes. */
export function paintBase(p: PaintCtx, whole: Settlement, opts: PaintBaseOpts = {}): void {
    const { c, st, S } = p;

    const s = itemsIn(whole, p.area);

    const rnd = mulberry32(hashSeed(`r${s.seedKey}`));

    const Nz = makeNoise(mulberry32(hashSeed(`g${s.seedKey}`)));

    c.clearRect(0, 0, s.w, s.h);
    c.lineCap = 'round';
    c.lineJoin = 'round';

    const painted = opts.look === 'painted';

    groundLayer(p, s, rnd, Nz);

    if (painted) paintedGround(p, s);

    opts.ground?.(c);
    drawFields(p, s);

    if (painted) paintedFields(p, s);

    paintCity(p, s, painted);

    for (const g of s.greens) {
        c.save();
        c.beginPath();
        c.arc(g.x, g.y, g.r, 0, TAU);
        c.fillStyle = st === 'c' ? '#8ab356' : '#e8e0b8';
        c.fill();
        c.strokeStyle = st === 'c' ? '#587a35' : S.ink;
        c.lineWidth = 1.4;
        c.stroke();
        c.restore();
    }

    paintLots(p, s);
    paintPlazas(p, s);

    for (const y of s.yards) drawYard(p, y);

    drawPaths(p, s);

    for (const r of s.roads) drawRoad(p, r, itemRnd(s, 'road', r.id));

    if (painted) paintedRuts(p, s);

    if (hasWater(s)) {
        bankPass(p, s);
        cutWater(c, s, coastFns(s));
    }

    opts.cut?.(c);

    if (whole.plazas[0] && !whole.houses.some((h) => h.id === whole.hallId)) {
        const cen = centroid(whole.plazas[0]);

        drawFountain(p, cen[0], cen[1], 11);
    }

    if (s.castle) {
        c.save();
        c.strokeStyle = 'rgba(0,0,0,.35)';
        c.lineWidth = 8;
        polyPath(c, s.castle.poly);
        c.translate(3, 4);
        c.stroke();
        c.restore();
    }
}
