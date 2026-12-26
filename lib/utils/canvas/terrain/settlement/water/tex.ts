import { bbox } from '@/lib/utils/terrain/settlement/geometry';
import { coastFns } from '@/lib/utils/terrain/settlement/scene';
import { gaussBlur } from '@/lib/utils/terrain/world/blur';
import type { Pt, Settlement } from '@/types/maps/terrain';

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

    // the root is taken on the rim only: inside and outside of it the squares tell the answer
    const inside = Math.max(0, soft ? radius - 0.5 : radius) ** 2 * (1 - 1e-9);

    const outside = (soft ? radius + 0.5 : radius) ** 2 * (1 + 1e-9);

    for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
            const t = clamp01(((x + 0.5 - a[0]) * dx + (y + 0.5 - a[1]) * dy) / len2);

            const ox = x + 0.5 - (a[0] + dx * t);

            const oy = y + 0.5 - (a[1] + dy * t);

            const d2 = ox * ox + oy * oy;

            if (d2 > outside) continue;

            if (d2 < inside) {
                visit(y * g.w + x, 1);

                continue;
            }

            const d = Math.hypot(ox, oy);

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

const toByte = (v: number) => Math.round(clamp01(v) * 255);

/** R = the water, G and B = how near it is, close by and from afar. */
function nearness(s: WaterSource, g: Grid, out: Grid, extra?: PaintedWater): Uint8ClampedArray<ArrayBuffer> {
    const hard = hardMask(s, g, extra);

    const near = gaussBlur(hard, g.w, g.h, 14);

    const far = gaussBlur(hard, g.w, g.h, 50);

    const m = new Uint8ClampedArray(out.w * out.h * 4);

    for (let y = 0, o = 0; y < out.h; y++) {
        for (let i = (y + PAD) * g.w + PAD, end = i + out.w; i < end; i++, o += 4) {
            m[o + 3] = 255;

            if (far[i] === 0 && near[i] === 0) continue;

            m[o] = toByte(hard[i]);
            m[o + 1] = toByte(near[i]);
            m[o + 2] = toByte(far[i]);
        }
    }

    return m;
}

const FLOW_SIGMA = 5;

const STILL = 128;

/** The course of the river as RG, 128 = none; the banks take over a little of it. */
function flowOf({ river }: WaterSource, g: Grid, out: Grid): Uint8ClampedArray<ArrayBuffer> {
    const flow = new Uint8ClampedArray(out.w * out.h * 4);

    for (let o = 0; o < flow.length; o += 4) {
        flow[o] = STILL;
        flow[o + 1] = STILL;
        flow[o + 3] = 255;
    }

    if (!river) return flow;

    const radius = (river.w + 34) / 2;

    // beyond the reach of the blur nothing flows
    const reach = radius + 3 * FLOW_SIGMA + 2;

    const [bx0, by0, bx1, by1] = bbox(river.pts);

    const x0 = Math.max(0, Math.floor(bx0 + PAD - reach));

    const y0 = Math.max(0, Math.floor(by0 + PAD - reach));

    const part: Grid = { w: Math.min(g.w, Math.ceil(bx1 + PAD + reach)) - x0, h: Math.min(g.h, Math.ceil(by1 + PAD + reach)) - y0 };

    if (part.w <= 0 || part.h <= 0) return flow;

    const fr = new Float32Array(part.w * part.h).fill(STILL);

    const fg = new Float32Array(part.w * part.h).fill(STILL);

    const pts = river.pts.map((p): Pt => [p[0] + PAD - x0, p[1] + PAD - y0]);

    for (let i = 0; i < pts.length - 1; i++) {
        const dx = pts[i + 1][0] - pts[i][0];

        const dy = pts[i + 1][1] - pts[i][1];

        const l = Math.hypot(dx, dy) || 1;

        const r = Math.floor(STILL + (127 * dx) / l);

        const gg = Math.floor(STILL + (127 * dy) / l);

        strokeSegment(part, pts[i], pts[i + 1], radius, (idx) => {
            fr[idx] = r;
            fg[idx] = gg;
        }, false);
    }

    const br = gaussBlur(fr, part.w, part.h, FLOW_SIGMA);

    const bg = gaussBlur(fg, part.w, part.h, FLOW_SIGMA);

    for (let y = Math.max(0, y0 - PAD); y < Math.min(out.h, y0 + part.h - PAD); y++) {
        for (let x = Math.max(0, x0 - PAD); x < Math.min(out.w, x0 + part.w - PAD); x++) {
            const i = (y + PAD - y0) * part.w + x + PAD - x0;

            const o = (y * out.w + x) * 4;

            flow[o] = Math.round(br[i]);
            flow[o + 1] = Math.round(bg[i]);
        }
    }

    return flow;
}

/** CPU port of buildWaterTex (location.html 943-959) in settlement units; null when there is no water. */
export function waterField(s: WaterSource, extra?: PaintedWater): WaterField | null {
    if (!hasWater(s) && !extra) return null;

    const out: Grid = { w: Math.max(1, Math.round(s.w)), h: Math.max(1, Math.round(s.h)) };

    const g: Grid = { w: out.w + 2 * PAD, h: out.h + 2 * PAD };

    return { ...out, m: nearness(s, g, out, extra), flow: flowOf(s, g, out) };
}
