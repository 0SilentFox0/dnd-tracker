import { type PaintCtx, polyPath, TAU } from '@/lib/utils/canvas/terrain/settlement/style';
import { bbox, centroid, rectCorners } from '@/lib/utils/terrain/settlement/geometry';
import { itemRnd } from '@/lib/utils/terrain/settlement/rng';
import type { Pt, Settlement, SYard } from '@/types/maps/terrain';

export function haystack(p: PaintCtx, x: number, y: number): void {
    const { c, st, S } = p;

    c.save();
    c.fillStyle = 'rgba(0,0,0,.25)';
    c.beginPath();
    c.ellipse(x + 4, y + 4, 6, 4, 0, 0, TAU);
    c.fill();

    if (st === 'c') {
        const g = c.createRadialGradient(x - 2, y - 2, 1, x, y, 7);

        g.addColorStop(0, '#efd78a');
        g.addColorStop(1, '#a8863a');
        c.fillStyle = g;
        c.strokeStyle = '#5e4718';
    } else {
        c.fillStyle = '#f0e4c6';
        c.strokeStyle = S.ink;
    }

    c.lineWidth = 1;
    c.beginPath();
    c.arc(x, y, 6, 0, TAU);
    c.fill();
    c.stroke();
    c.restore();
}

const FIELD_PAL: Record<string, string[]> = {
    plough: ['#8a6a40', '#7a5c34'],
    wheat: ['#cdb25a', '#bd9f45'],
    green: ['#7fa240', '#6a8f33'],
    flax: ['#9fae5a', '#8a9bb0'],
    orchard: ['#7ea64a', '#6e9a3c'],
};

function drawHedge(c: CanvasRenderingContext2D, poly: Pt[], rnd: () => number): void {
    for (let i = 0; i < poly.length; i++) {
        const a = poly[i];

        const b = poly[(i + 1) % poly.length];

        const L = Math.hypot(b[0] - a[0], b[1] - a[1]);

        for (let d = 0; d < L; d += 9 + rnd() * 4) {
            const t = d / L;

            c.fillStyle = rnd() < 0.5 ? '#3f6b25' : '#5b8a33';
            c.beginPath();
            c.arc(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 2 + rnd() * 1.6, 0, TAU);
            c.fill();
        }
    }
}

export function drawFields(p: PaintCtx, M: Settlement): void {
    const { c, st, S } = p;

    for (const f of M.fields) {
        const poly = f.poly;

        const rnd = itemRnd(M, 'field', f.id);

        c.save();
        polyPath(c, poly);

        if (st === 'c') {
            const pal = FIELD_PAL[f.kind];

            c.fillStyle = pal[0];
            c.fill();
            c.clip();

            const [x0, y0, x1, y1] = bbox(poly);

            const r = Math.hypot(x1 - x0, y1 - y0) / 2;

            c.translate((x0 + x1) / 2, (y0 + y1) / 2);
            c.rotate(f.a);

            if (f.kind !== 'orchard') {
                const sp = f.kind === 'plough' ? 6 : 5.5;

                for (let y = -r; y < r; y += sp) {
                    c.strokeStyle = pal[1];
                    c.lineWidth = sp * 0.5;
                    c.beginPath();
                    c.moveTo(-r, y);
                    c.lineTo(r, y);
                    c.stroke();
                    c.strokeStyle = 'rgba(255,255,230,.14)';
                    c.lineWidth = 1;
                    c.beginPath();
                    c.moveTo(-r, y - sp * 0.35);
                    c.lineTo(r, y - sp * 0.35);
                    c.stroke();
                    c.strokeStyle = 'rgba(30,20,0,.18)';
                    c.beginPath();
                    c.moveTo(-r, y + sp * 0.3);
                    c.lineTo(r, y + sp * 0.3);
                    c.stroke();
                }
            }

            c.restore();
            c.save();
            polyPath(c, poly);
            c.strokeStyle = 'rgba(25,50,18,.8)';
            c.lineWidth = 3.2;
            c.lineJoin = 'round';
            c.stroke();
            c.strokeStyle = '#4d7a2c';
            c.lineWidth = 1.6;
            c.stroke();

            drawHedge(c, poly, rnd);
        } else {
            c.fillStyle = 'rgba(240,228,198,.6)';
            c.fill();
            c.clip();

            const [x0, y0, x1, y1] = bbox(poly);

            const r = Math.hypot(x1 - x0, y1 - y0) / 2;

            c.translate((x0 + x1) / 2, (y0 + y1) / 2);
            c.rotate(f.a);

            if (f.kind !== 'orchard') {
                c.strokeStyle = S.ink;
                c.lineWidth = 0.9;
                c.globalAlpha = 0.75;

                const sp = f.kind === 'plough' ? 5 : 4.2;

                c.beginPath();

                for (let y = -r; y < r; y += sp) {
                    c.moveTo(-r, y);
                    c.lineTo(r, y);
                }

                c.stroke();
            }

            c.restore();
            c.save();
            polyPath(c, poly);
            c.strokeStyle = S.ink;
            c.lineWidth = 1.6;
            c.stroke();
        }

        c.restore();

        if (f.hay) {
            const [cx0, cy0] = centroid(poly);

            for (let k = 0; k < 2; k++) haystack(p, cx0 + rnd() * 30 - 15, cy0 + rnd() * 20 - 10);
        }
    }
}

export function drawYard(p: PaintCtx, y: SYard): void {
    const { c, st, S } = p;

    const poly = rectCorners(y);

    polyPath(c, poly);

    if (st === 'c') {
        c.fillStyle = y.churchyard ? '#86a54e' : y.fill || '#9ab35c';
        c.fill();

        if (!y.dirt) {
            c.save();
            polyPath(c, poly);
            c.clip();
            c.strokeStyle = 'rgba(60,85,30,.4)';
            c.lineWidth = 1.2;
            c.translate(y.x, y.y);
            c.rotate(y.a);

            for (let k = -y.h / 2 + 4; k < y.h / 2; k += 4) {
                c.beginPath();
                c.moveTo(-y.w / 2, k);
                c.lineTo(y.w / 2, k);
                c.stroke();
            }

            c.restore();
        }

        c.save();
        c.strokeStyle = '#5d4326';
        c.lineWidth = 1.3;
        c.setLineDash([2.5, 2]);
        polyPath(c, poly);
        c.stroke();
        c.restore();

        return;
    }

    c.fillStyle = 'rgba(240,228,198,.5)';
    c.fill();
    c.save();
    c.strokeStyle = S.ink;
    c.lineWidth = 1;
    c.setLineDash([3, 2.5]);
    polyPath(c, poly);
    c.stroke();
    c.restore();
}

export function drawFountain(p: PaintCtx, x: number, y: number, r: number): void {
    const { c, st, S } = p;

    const disc = (rad: number, col: string, cx = x, cy = y) => {
        c.fillStyle = col;
        c.beginPath();
        c.arc(cx, cy, rad, 0, TAU);
        c.fill();
    };

    c.save();

    if (st === 'c') {
        disc(r + 2, 'rgba(0,0,0,.3)', x + 3, y + 4);
        disc(r + 1.5, '#8f8878');
        disc(r, '#c7c0ae');
        disc(r - 3, '#58a0b5');
        disc(r * 0.45, '#8ccbd5', x - 1, y - 1);
        disc(3, '#d6cfbd');
        c.strokeStyle = '#3d352a';
        c.lineWidth = 1;
        c.beginPath();
        c.arc(x, y, r + 1.5, 0, TAU);
        c.stroke();
    } else {
        c.strokeStyle = S.ink;
        c.lineWidth = 1.5;
        disc(r, '#f0e4c6');
        c.stroke();
        c.beginPath();
        c.arc(x, y, r - 3.5, 0, TAU);
        c.stroke();
        c.beginPath();
        c.arc(x, y, 2.5, 0, TAU);
        c.stroke();
    }

    c.restore();
}
