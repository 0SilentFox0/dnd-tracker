import { eachDot, strew } from '@/lib/utils/canvas/terrain/settlement/ground/dots';
import { hslToRgb, type PaintCtx, patMatrix, TAU } from '@/lib/utils/canvas/terrain/settlement/style';
import { clamp } from '@/lib/utils/common/clamp';
import { memoLast } from '@/lib/utils/common/memo-last';
import { hashSeed, makeNoise, mulberry32, type ProtoNoise } from '@/lib/utils/terrain/settlement/rng';
import type { Settlement } from '@/types/maps/terrain';

/** Writes the RGBA of the point at `i`. */
type PaintPixel = (out: Uint8ClampedArray, i: number, x: number, y: number) => void;

const noiseFor = memoLast((seedKey: string) => makeNoise(mulberry32(hashSeed(`g${seedKey}`))));

const streamFor = (seedKey: string) => mulberry32(hashSeed(`r${seedKey}`));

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

const FLOWERS = ['rgba(255,250,230,.85)', 'rgba(250,225,90,.85)', 'rgba(245,170,200,.8)', 'rgba(190,170,240,.8)'];

/** Blades of grass and the flowers between them, drawn from one stream. */
const meadowDots = memoLast((seedKey: string, W: number, H: number) => {
    const rnd = streamFor(seedKey);

    const N = noiseFor(seedKey);

    const blades = strew((W * H) / 270, 5, (d, i) => {
        d[i] = rnd() * W;
        d[i + 1] = rnd() * H;
        d[i + 2] = rnd() < 0.5 ? 1 : 0;
        d[i + 3] = rnd() * 3 - 1.5;
        d[i + 4] = 2 + rnd() * 3;
    });

    const flowers = strew((W * H) / 2200, 4, (d, i) => {
        d[i] = rnd() * W;
        d[i + 1] = rnd() * H;

        if (N.fbm(d[i] / 60 + 9, d[i + 1] / 60, 2) < 0.5) return false;

        d[i + 2] = Math.floor(rnd() * FLOWERS.length);
        d[i + 3] = 0.9 + rnd() * 0.7;
    });

    return { blades, flowers };
});

function drawMeadow({ c, area }: PaintCtx, { seedKey, w, h }: Settlement): void {
    const { blades, flowers } = meadowDots(seedKey, w, h);

    eachDot(blades, area, 6, (i, x, y) => {
        c.strokeStyle = blades.data[i + 2] ? 'rgba(190,215,110,.24)' : 'rgba(40,70,20,.24)';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + blades.data[i + 3], y - blades.data[i + 4]);
        c.stroke();
    });
    eachDot(flowers, area, 2, (i, x, y) => {
        c.fillStyle = FLOWERS[flowers.data[i + 2]];
        c.beginPath();
        c.arc(x, y, flowers.data[i + 3], 0, TAU);
        c.fill();
    });
}

function meadow(p: PaintCtx, M: Settlement): void {
    const { c } = p;

    const tx = p.tex.biome[M.biome];

    c.imageSmoothingQuality = 'high';
    drawNoise(p, M, grassPixel(M, noiseFor(M.seedKey)));

    if (tx) layTexture(p, tx, M.w, M.h);

    c.save();
    drawMeadow(p, M);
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

/** Fibres of the paper, tufts of grass and specks on the bare ground, drawn from one stream. */
const penDots = memoLast((seedKey: string, W: number, H: number) => {
    const rnd = streamFor(seedKey);

    const N = noiseFor(seedKey);

    const fibres = strew((W * H) / 540, 5, (d, i) => {
        d[i] = rnd() * W;
        d[i + 1] = rnd() * H;
        d[i + 2] = 0.05 + rnd() * 0.08;
        d[i + 3] = rnd() * 10 - 5;
        d[i + 4] = rnd() * 10 - 5;
    });

    const tufts = strew((W * H) / 2100, 2, (d, i) => {
        d[i] = rnd() * W;
        d[i + 1] = rnd() * H;
    });

    const specks = strew((W * H) / 700, 2, (d, i) => {
        d[i] = rnd() * W;
        d[i + 1] = rnd() * H;

        return N.fbm(d[i] / 34 + 90, d[i + 1] / 34 + 14, 3) >= 0.64;
    });

    return { fibres, tufts, specks };
});

function drawPenMarks({ c, area }: PaintCtx, { seedKey, w, h }: Settlement): void {
    const { fibres, tufts, specks } = penDots(seedKey, w, h);

    eachDot(fibres, area, 6, (i, x, y) => {
        c.strokeStyle = `rgba(90,60,25,${fibres.data[i + 2]})`;
        c.lineWidth = 0.8;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + fibres.data[i + 3], y + fibres.data[i + 4]);
        c.stroke();
    });
    c.strokeStyle = 'rgba(69,48,26,.35)';
    c.lineWidth = 1;
    eachDot(tufts, area, 6, (_, x, y) => {
        c.beginPath();
        c.moveTo(x - 3, y);
        c.lineTo(x - 1, y - 4);
        c.moveTo(x, y);
        c.lineTo(x, y - 5);
        c.moveTo(x + 3, y);
        c.lineTo(x + 1, y - 4);
        c.stroke();
    });
    c.fillStyle = 'rgba(69,48,26,.4)';
    eachDot(specks, area, 2, (_, x, y) => c.fillRect(x, y, 1.2, 1.2));
}

function parchment(p: PaintCtx, M: Settlement): void {
    const { c } = p;

    c.fillStyle = p.S.ground;
    c.fillRect(0, 0, M.w, M.h);
    drawNoise(p, M, stainPixel(noiseFor(M.seedKey)));
    c.save();
    drawPenMarks(p, M);
    c.restore();
}

/** Ground without anything on it. */
export function groundLayer(p: PaintCtx, M: Settlement): void {
    if (p.st === 'c') meadow(p, M);
    else parchment(p, M);
}
