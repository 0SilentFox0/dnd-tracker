import { coastFns } from '@/lib/utils/terrain/settlement/scene';
import { gaussBlur } from '@/lib/utils/terrain/world/blur';
import type { Pt, Settlement } from '@/types/terrain';

export const hasWater = (s: Pick<Settlement, 'river' | 'coast' | 'ponds'>): boolean => !!(s.river || s.coast || s.ponds.length);

/** Water painted with ground materials: a coverage mask over the whole settlement. */
export interface PaintedWater {
    mask: Uint8Array;
    w: number;
    h: number;
}

/** What the water field is computed from. */
export type WaterSource = Pick<Settlement, 'w' | 'h' | 'seedKey' | 'kind' | 'river' | 'coast' | 'ponds'>;

export interface WaterField {
    w: number;
    h: number;
    m: Uint8ClampedArray<ArrayBuffer>;
    flow: Uint8ClampedArray<ArrayBuffer>;
}

const PAD = 80;

interface Grid {
    w: number;
    h: number;
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

function fillPoly(out: Float32Array, g: Grid, poly: Pt[]): void {
    const n = poly.length;

    if (n < 3) return;

    const xs: number[] = [];

    for (let y = 0; y < g.h; y++) {
        const cy = y + 0.5;

        xs.length = 0;

        for (let i = 0; i < n; i++) {
            const a = poly[i];

            const b = poly[(i + 1) % n];

            if ((a[1] <= cy) === (b[1] <= cy)) continue;

            xs.push(a[0] + ((cy - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
        }

        xs.sort((p, q) => p - q);

        for (let k = 0; k + 1 < xs.length; k += 2) {
            const x0 = Math.max(0, Math.round(xs[k] - 0.5));

            const x1 = Math.min(g.w - 1, Math.round(xs[k + 1] - 0.5));

            for (let x = x0; x <= x1; x++) out[y * g.w + x] = 1;
        }
    }
}

// Capsule distance test; `soft` anti-aliases the rim, the flow strokes stay hard.
function strokeSegment(g: Grid, a: Pt, b: Pt, radius: number, visit: (i: number, cover: number) => void, soft: boolean): void {
    const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0]) - radius - 1));

    const x1 = Math.min(g.w - 1, Math.ceil(Math.max(a[0], b[0]) + radius + 1));

    const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1]) - radius - 1));

    const y1 = Math.min(g.h - 1, Math.ceil(Math.max(a[1], b[1]) + radius + 1));

    const dx = b[0] - a[0];

    const dy = b[1] - a[1];

    const len2 = dx * dx + dy * dy || 1;

    for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
            const t = clamp01(((x + 0.5 - a[0]) * dx + (y + 0.5 - a[1]) * dy) / len2);

            const d = Math.hypot(x + 0.5 - (a[0] + dx * t), y + 0.5 - (a[1] + dy * t));

            const cover = soft ? clamp01(radius - d + 0.5) : d <= radius ? 1 : 0;

            if (cover > 0) visit(y * g.w + x, cover);
        }
    }
}

// Same smoothing as smPath: quadratic curves through edge midpoints.
function smoothPoly(p: Pt[]): Pt[] {
    const n = p.length;

    const mid = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

    const out: Pt[] = [];

    for (let i = 0; i < n; i++) {
        const s = mid(p[(i + n - 1) % n], p[i]);

        const e = mid(p[i], p[(i + 1) % n]);

        for (let k = 0; k < 8; k++) {
            const t = k / 8;

            const u = 1 - t;

            out.push([u * u * s[0] + 2 * u * t * p[i][0] + t * t * e[0], u * u * s[1] + 2 * u * t * p[i][1] + t * t * e[1]]);
        }
    }

    return out;
}

function hardMask(s: WaterSource, g: Grid, extra?: PaintedWater): Float32Array {
    const out = new Float32Array(g.w * g.h);

    const shift = (p: Pt): Pt => [p[0] + PAD, p[1] + PAD];

    if (s.river) {
        const pts = s.river.pts.map(shift);

        for (let i = 0; i < pts.length - 1; i++) {
            strokeSegment(g, pts[i], pts[i + 1], s.river.w / 2, (idx, c) => (out[idx] = Math.max(out[idx], c)), true);
        }
    }

    const cf = coastFns(s);

    if (s.coast && cf) {
        const co = s.coast;

        fillPoly(out, g, co.pts.concat([cf.toWorld(co.len + 60, -400), cf.toWorld(-60, -400)]).map(shift));
    }

    for (const pond of s.ponds) fillPoly(out, g, smoothPoly(pond).map(shift));

    if (extra) {
        for (let y = 0; y < s.h; y++) {
            const sy = Math.min(extra.h - 1, Math.floor((y / s.h) * extra.h));

            for (let x = 0; x < s.w; x++) {
                const v = extra.mask[sy * extra.w + Math.min(extra.w - 1, Math.floor((x / s.w) * extra.w))] / 255;

                const idx = (y + PAD) * g.w + x + PAD;

                if (v > out[idx]) out[idx] = v;
            }
        }
    }

    return out;
}

function crop(src: Float32Array, g: Grid, w: number, h: number): Float32Array {
    const out = new Float32Array(w * h);

    for (let y = 0; y < h; y++) out.set(src.subarray((y + PAD) * g.w + PAD, (y + PAD) * g.w + PAD + w), y * w);

    return out;
}

const toByte = (v: number) => Math.round(clamp01(v) * 255);

/** CPU port of buildWaterTex (location.html 943-959) in settlement units; null when there is no water. */
export function waterField(s: WaterSource, extra?: PaintedWater): WaterField | null {
    if (!hasWater(s) && !extra) return null;

    const w = Math.max(1, Math.round(s.w));

    const h = Math.max(1, Math.round(s.h));

    const g: Grid = { w: w + 2 * PAD, h: h + 2 * PAD };

    const hard = hardMask(s, g, extra);

    const d0 = crop(hard, g, w, h);

    const d1 = crop(gaussBlur(hard, g.w, g.h, 14), g, w, h);

    const d2 = crop(gaussBlur(hard, g.w, g.h, 50), g, w, h);

    const m = new Uint8ClampedArray(w * h * 4);

    for (let i = 0; i < w * h; i++) {
        m[i * 4] = toByte(d0[i]);
        m[i * 4 + 1] = toByte(d1[i]);
        m[i * 4 + 2] = toByte(d2[i]);
        m[i * 4 + 3] = 255;
    }

    const fr = new Float32Array(g.w * g.h).fill(128);

    const fg = new Float32Array(g.w * g.h).fill(128);

    if (s.river) {
        const pts = s.river.pts.map((p): Pt => [p[0] + PAD, p[1] + PAD]);

        for (let i = 0; i < pts.length - 1; i++) {
            const dx = pts[i + 1][0] - pts[i][0];

            const dy = pts[i + 1][1] - pts[i][1];

            const l = Math.hypot(dx, dy) || 1;

            const r = Math.floor(128 + (127 * dx) / l);

            const gg = Math.floor(128 + (127 * dy) / l);

            strokeSegment(g, pts[i], pts[i + 1], (s.river.w + 34) / 2, (idx) => {
                fr[idx] = r;
                fg[idx] = gg;
            }, false);
        }
    }

    const br = crop(gaussBlur(fr, g.w, g.h, 5), g, w, h);

    const bg = crop(gaussBlur(fg, g.w, g.h, 5), g, w, h);

    const flow = new Uint8ClampedArray(w * h * 4);

    for (let i = 0; i < w * h; i++) {
        flow[i * 4] = Math.round(br[i]);
        flow[i * 4 + 1] = Math.round(bg[i]);
        flow[i * 4 + 3] = 255;
    }

    return { w, h, m, flow };
}
