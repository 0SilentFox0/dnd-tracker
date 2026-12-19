import { hslToRgb, type PaintCtx, patMatrix, polyPath, TAU } from '@/lib/utils/canvas/terrain/settlement/style';
import { clamp } from '@/lib/utils/common/clamp';
import { bbox, centroid, rectCorners } from '@/lib/utils/terrain/settlement/geometry';
import type { ProtoNoise } from '@/lib/utils/terrain/settlement/rng';
import type { Settlement, SYard } from '@/types/terrain';

const pickC = (rnd: () => number, a: string[]) => a[Math.floor(rnd() * a.length)];

export function groundLayer(p: PaintCtx, M: Settlement, rnd: () => number, N: ProtoNoise): void {
    const { c, st, S } = p;

    const W = M.w;

    const H = M.h;

    const lw = Math.round(W / 4);

    const lh = Math.round(H / 4);

    const oc = p.createCanvas(lw, lh);

    const oc2 = oc.getContext('2d')!;

    const id = oc2.createImageData(lw, lh);

    if (st === 'c') {
        const A = M.biome === 'jungle-floor-2' ? [[104, 26, 32], [108, 32, 40]] : [[100, 34, 40], [104, 40, 46]];

        for (let y = 0; y < lh; y++) {
            for (let x = 0; x < lw; x++) {
                const f = N.fbm(x / 55 + 3, y / 55 + 8, 4);

                const g = N.fbm(x / 20 + 30, y / 20 + 2, 2);

                const t = clamp(f * 1.5 - 0.2, 0, 1);

                let h = A[0][0] + (g - 0.5) * 18;

                let s = A[0][1] + (A[1][1] - A[0][1]) * t;

                let l = A[0][2] + (A[1][2] - A[0][2]) * t - 4 + g * 6;

                const dry = Math.max(0, N.fbm(x / 70 + 60, y / 70 + 3, 3) - 0.58) * 4;

                h -= dry * 14;
                s -= dry * 5;
                l += dry * 4;

                const dt = clamp((N.fbm(x / 34 + 90, y / 34 + 14, 4) - 0.64) * 9, 0, 1);

                let col = hslToRgb(h, s / 100, l / 100);

                if (dt > 0) {
                    const d = hslToRgb(42 + g * 10, 0.2, 0.42 + g * 0.08);

                    col = col.map((v, i) => v + (d[i] - v) * dt * 0.55) as [number, number, number];
                }

                const i = (y * lw + x) * 4;

                id.data[i] = col[0];
                id.data[i + 1] = col[1];
                id.data[i + 2] = col[2];
                id.data[i + 3] = 255;
            }
        }

        oc2.putImageData(id, 0, 0);
        c.imageSmoothingQuality = 'high';
        c.drawImage(oc, 0, 0, W, H);

        const tx = p.tex.biome[M.biome];

        if (tx) {
            const lay = (s: number, rot: number, al: number, op: GlobalCompositeOperation) => {
                const pat = c.createPattern(tx, 'repeat');

                pat?.setTransform(patMatrix(0, 0, rot, s));
                c.save();
                c.globalAlpha = al;
                c.globalCompositeOperation = op;
                c.fillStyle = pat ?? '#000';
                c.fillRect(0, 0, W, H);
                c.restore();
            };

            lay(2.4, 0, 0.5, 'overlay');
            lay(1.55, 33, 0.3, 'soft-light');
            lay(3.3, 71, 0.25, 'overlay');
            lay(0.9, 12, 0.18, 'soft-light');
        }

        const n = (W * H) / 270;

        c.save();

        for (let i = 0; i < n; i++) {
            const x = rnd() * W;

            const y = rnd() * H;

            const light = rnd() < 0.5;

            c.strokeStyle = light ? 'rgba(190,215,110,.24)' : 'rgba(40,70,20,.24)';
            c.lineWidth = 1;
            c.beginPath();
            c.moveTo(x, y);
            c.lineTo(x + rnd() * 3 - 1.5, y - 2 - rnd() * 3);
            c.stroke();
        }

        for (let i = 0; i < (W * H) / 2200; i++) {
            const x = rnd() * W;

            const y = rnd() * H;

            if (N.fbm(x / 60 + 9, y / 60, 2) < 0.5) continue;

            c.fillStyle = pickC(rnd, ['rgba(255,250,230,.85)', 'rgba(250,225,90,.85)', 'rgba(245,170,200,.8)', 'rgba(190,170,240,.8)']);
            c.beginPath();
            c.arc(x, y, 0.9 + rnd() * 0.7, 0, TAU);
            c.fill();
        }

        c.restore();

        return;
    }

    c.fillStyle = S.ground;
    c.fillRect(0, 0, W, H);

    for (let y = 0; y < lh; y++) {
        for (let x = 0; x < lw; x++) {
            const f = N.fbm(x / 45 + 3, y / 45 + 8, 4);

            const g = N(x / 3, y / 3);

            const dt = Math.max(0, N.fbm(x / 30 + 90, y / 30 + 14, 3) - 0.6) * 3;

            const k = (f - 0.5) * 0.5 + (g - 0.5) * 0.07 + dt * 0.2;

            const i = (y * lw + x) * 4;

            id.data[i] = 60;
            id.data[i + 1] = 38;
            id.data[i + 2] = 14;
            id.data[i + 3] = clamp((0.12 + k) * 255 * 0.55, 0, 255);
        }
    }

    oc2.putImageData(id, 0, 0);
    c.drawImage(oc, 0, 0, W, H);
    c.save();

    for (let i = 0; i < (W * H) / 540; i++) {
        const x = rnd() * W;

        const y = rnd() * H;

        c.strokeStyle = `rgba(90,60,25,${0.05 + rnd() * 0.08})`;
        c.lineWidth = 0.8;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + rnd() * 10 - 5, y + rnd() * 10 - 5);
        c.stroke();
    }

    c.strokeStyle = 'rgba(69,48,26,.35)';
    c.lineWidth = 1;

    for (let i = 0; i < (W * H) / 2100; i++) {
        const x = rnd() * W;

        const y = rnd() * H;

        c.beginPath();
        c.moveTo(x - 3, y);
        c.lineTo(x - 1, y - 4);
        c.moveTo(x, y);
        c.lineTo(x, y - 5);
        c.moveTo(x + 3, y);
        c.lineTo(x + 1, y - 4);
        c.stroke();
    }

    c.fillStyle = 'rgba(69,48,26,.4)';

    for (let i = 0; i < (W * H) / 700; i++) {
        const x = rnd() * W;

        const y = rnd() * H;

        if (N.fbm(x / 34 + 90, y / 34 + 14, 3) < 0.64) continue;

        c.fillRect(x, y, 1.2, 1.2);
    }

    c.restore();
}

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

export function drawFields(p: PaintCtx, M: Settlement, rnd: () => number): void {
    const { c, st, S } = p;

    for (const f of M.fields) {
        const poly = f.poly;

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
