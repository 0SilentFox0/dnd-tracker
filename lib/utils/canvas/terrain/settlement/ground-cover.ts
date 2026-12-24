import { inArea } from '@/lib/utils/canvas/terrain/settlement/bounds';
import { hslToRgb, type PaintCtx, patMatrix, TAU } from '@/lib/utils/canvas/terrain/settlement/style';
import { clamp } from '@/lib/utils/common/clamp';
import type { ProtoNoise } from '@/lib/utils/terrain/settlement/rng';
import type { Settlement } from '@/types/terrain';

/** Writes the RGBA of the point at `i`. */
type PaintPixel = (out: Uint8ClampedArray, i: number, x: number, y: number) => void;

const pickC = (rnd: () => number, a: string[]) => a[Math.floor(rnd() * a.length)];

/** Paints the whole map from a picture of a quarter of its size. */
function drawNoise(p: PaintCtx, { w, h, seedKey, biome }: Settlement, paint: PaintPixel): void {
    const picture = () => {
        const lw = Math.round(w / 4);

        const lh = Math.round(h / 4);

        const small = p.createCanvas(lw, lh);

        const sc = small.getContext('2d')!;

        const id = sc.createImageData(lw, lh);

        for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) paint(id.data, (y * lw + x) * 4, x, y);

        sc.putImageData(id, 0, 0);

        return small;
    };

    p.c.drawImage(p.noise ? p.noise([p.st, biome, seedKey, w, h].join('|'), picture) : picture(), 0, 0, w, h);
}

/** Mottled grass with dry and bare patches. */
function grassPixel(M: Settlement, N: ProtoNoise): PaintPixel {
    const A = M.biome === 'jungle-floor-2' ? [[104, 26, 32], [108, 32, 40]] : [[100, 34, 40], [104, 40, 46]];

    return (out, i, x, y) => {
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

            col = col.map((v, ch) => v + (d[ch] - v) * dt * 0.55) as [number, number, number];
        }

        out[i] = col[0];
        out[i + 1] = col[1];
        out[i + 2] = col[2];
        out[i + 3] = 255;
    };
}

function layTexture({ c }: PaintCtx, tx: CanvasImageSource, W: number, H: number): void {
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

function drawBlades({ c, area }: PaintCtx, W: number, H: number, rnd: () => number): void {
    const n = (W * H) / 270;

    for (let i = 0; i < n; i++) {
        const x = rnd() * W;

        const y = rnd() * H;

        const light = rnd() < 0.5;

        const dx = rnd() * 3 - 1.5;

        const dy = 2 + rnd() * 3;

        if (!inArea(area, x, y, 6)) continue;

        c.strokeStyle = light ? 'rgba(190,215,110,.24)' : 'rgba(40,70,20,.24)';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + dx, y - dy);
        c.stroke();
    }
}

function drawFlowers({ c, area }: PaintCtx, W: number, H: number, rnd: () => number, N: ProtoNoise): void {
    for (let i = 0; i < (W * H) / 2200; i++) {
        const x = rnd() * W;

        const y = rnd() * H;

        if (N.fbm(x / 60 + 9, y / 60, 2) < 0.5) continue;

        const col = pickC(rnd, ['rgba(255,250,230,.85)', 'rgba(250,225,90,.85)', 'rgba(245,170,200,.8)', 'rgba(190,170,240,.8)']);

        const r = 0.9 + rnd() * 0.7;

        if (!inArea(area, x, y, 2)) continue;

        c.fillStyle = col;
        c.beginPath();
        c.arc(x, y, r, 0, TAU);
        c.fill();
    }
}

function meadow(p: PaintCtx, M: Settlement, rnd: () => number, N: ProtoNoise): void {
    const { c } = p;

    const tx = p.tex.biome[M.biome];

    c.imageSmoothingQuality = 'high';
    drawNoise(p, M, grassPixel(M, N));

    if (tx) layTexture(p, tx, M.w, M.h);

    c.save();
    drawBlades(p, M.w, M.h, rnd);
    drawFlowers(p, M.w, M.h, rnd, N);
    c.restore();
}

function stainPixel(N: ProtoNoise): PaintPixel {
    return (out, i, x, y) => {
        const f = N.fbm(x / 45 + 3, y / 45 + 8, 4);

        const g = N(x / 3, y / 3);

        const dt = Math.max(0, N.fbm(x / 30 + 90, y / 30 + 14, 3) - 0.6) * 3;

        const k = (f - 0.5) * 0.5 + (g - 0.5) * 0.07 + dt * 0.2;

        out[i] = 60;
        out[i + 1] = 38;
        out[i + 2] = 14;
        out[i + 3] = clamp((0.12 + k) * 255 * 0.55, 0, 255);
    };
}

/** Fibres of the paper, tufts of grass and dots on the bare ground. */
function drawPenMarks({ c, area }: PaintCtx, W: number, H: number, rnd: () => number, N: ProtoNoise): void {
    for (let i = 0; i < (W * H) / 540; i++) {
        const x = rnd() * W;

        const y = rnd() * H;

        const alpha = 0.05 + rnd() * 0.08;

        const dx = rnd() * 10 - 5;

        const dy = rnd() * 10 - 5;

        if (!inArea(area, x, y, 6)) continue;

        c.strokeStyle = `rgba(90,60,25,${alpha})`;
        c.lineWidth = 0.8;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + dx, y + dy);
        c.stroke();
    }

    c.strokeStyle = 'rgba(69,48,26,.35)';
    c.lineWidth = 1;

    for (let i = 0; i < (W * H) / 2100; i++) {
        const x = rnd() * W;

        const y = rnd() * H;

        if (!inArea(area, x, y, 6)) continue;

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

        if (!inArea(area, x, y, 2) || N.fbm(x / 34 + 90, y / 34 + 14, 3) < 0.64) continue;

        c.fillRect(x, y, 1.2, 1.2);
    }
}

function parchment(p: PaintCtx, M: Settlement, rnd: () => number, N: ProtoNoise): void {
    const { c } = p;

    c.fillStyle = p.S.ground;
    c.fillRect(0, 0, M.w, M.h);
    drawNoise(p, M, stainPixel(N));
    c.save();
    drawPenMarks(p, M.w, M.h, rnd, N);
    c.restore();
}

/** Ground without anything on it. The generator that follows continues the draws of `rnd`. */
export function groundLayer(p: PaintCtx, M: Settlement, rnd: () => number, N: ProtoNoise): void {
    if (p.st === 'c') meadow(p, M, rnd, N);
    else parchment(p, M, rnd, N);
}
