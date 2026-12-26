import { clamp } from '@/lib/utils/common/clamp';
import { bbox } from '@/lib/utils/terrain/settlement/geometry';
import type { Pt, RoofKind, TerrainStyle } from '@/types/maps/terrain';

export const TAU = Math.PI * 2;

export const STY = {
    c: {
        ground: '#7b9a49',
        ink: '#2c2314',
        dirt: ['rgba(86,66,32,.30)', '#a68b57', '#cdb482', 'rgba(236,219,170,.65)'],
        street: ['#5f523e', '#bfb090'],
        cityBase: '#b3a483',
        lot: '#a9a07a',
        plaza: '#cdbf9d',
        lawn: '#7fa04a',
        bailey: '#b5a888',
        water: { foam: '#eaf6f2' },
    },
    p: {
        ground: '#e8d9b5',
        ink: '#45301a',
        dirt: ['rgba(69,48,26,.0)', '#d9c79c', '#e3d3ab', 'rgba(240,228,198,.0)'],
        street: ['#45301a', '#e1d1a8'],
        cityBase: '#dccba0',
        lot: '#e6d8b0',
        plaza: '#efe3c3',
        lawn: '#e3dcb0',
        bailey: '#e6d8b2',
        water: { foam: '#45301a' },
    },
};

/** A part of the settlement in su: x0, y0, x1, y1. */
export type Box = readonly [number, number, number, number];

export type StyleKey = 'c' | 'p';

export type StyleDef = (typeof STY)['c'];

export const styleKey = (s: TerrainStyle): StyleKey => (s === 'ink' ? 'p' : 'c');

export const LDIR: Pt = [-0.55, -0.83];

export interface SettlementTextures {
    biome: Partial<Record<'savanna-grass-1' | 'jungle-floor-2', CanvasImageSource>>;
    pat: Partial<Record<RoofKind, CanvasPattern | null>>;
    avg: Record<RoofKind, [number, number, number]>;
    roofSrc: Partial<Record<RoofKind, CanvasImageSource>>;
}

export interface PaintCtx {
    c: CanvasRenderingContext2D;
    st: StyleKey;
    S: StyleDef;
    tex: SettlementTextures;
    createCanvas(w: number, h: number): HTMLCanvasElement;
    /** Reused shadow scratch canvases (cleared on every call); absent = fresh canvases per paint. */
    shadows?: (w: number, h: number) => [HTMLCanvasElement, HTMLCanvasElement];
    labels?: { north: string };
    /** Thumbnails: no cartouche or compass. */
    bare?: true;
    /** The canvas shows only this part of the settlement: what cannot be seen there is left out. */
    area?: Box;
    /** Keeps the small picture under the ground between paints: only its first paint computes the noise. */
    noise?: (key: string, make: () => HTMLCanvasElement) => HTMLCanvasElement;
}

export const hsl = (h: number, s: number, l: number) => `hsl(${h},${s}%,${clamp(l, 4, 96)}%)`;

export const rgb = (a: readonly number[], m = 1) =>
    `rgb(${Math.min(255, a[0] * m) | 0},${Math.min(255, a[1] * m) | 0},${Math.min(255, a[2] * m) | 0})`;

export const polyPath = (c: CanvasRenderingContext2D, p: Pt[]) => {
    c.beginPath();
    c.moveTo(p[0][0], p[0][1]);

    for (let i = 1; i < p.length; i++) c.lineTo(p[i][0], p[i][1]);

    c.closePath();
};

export const linePath = (c: CanvasRenderingContext2D, pts: Pt[]) => {
    c.beginPath();
    c.moveTo(pts[0][0], pts[0][1]);

    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
};

export const smPath = (c: CanvasRenderingContext2D, p: Pt[]) => {
    c.beginPath();

    const n = p.length;

    const m = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

    const s = m(p[n - 1], p[0]);

    c.moveTo(s[0], s[1]);

    for (let i = 0; i < n; i++) {
        const e = m(p[i], p[(i + 1) % n]);

        c.quadraticCurveTo(p[i][0], p[i][1], e[0], e[1]);
    }

    c.closePath();
};

export function strokeLine(
    c: CanvasRenderingContext2D,
    pts: Pt[],
    w: number,
    col: string,
    alpha = 1,
    cap: CanvasLineCap = 'round',
    dash: number[] | null = null
): void {
    c.save();
    c.globalAlpha = alpha;
    c.strokeStyle = col;
    c.lineWidth = w;
    c.lineJoin = 'round';
    c.lineCap = cap;

    if (dash) c.setLineDash(dash);

    linePath(c, pts);
    c.stroke();
    c.restore();
}

export function hatchPoly(c: CanvasRenderingContext2D, poly: Pt[], ang: number, sp: number, col: string, lw = 0.8, alpha = 0.6): void {
    c.save();
    polyPath(c, poly);
    c.clip();

    const [x0, y0, x1, y1] = bbox(poly);

    const r = Math.hypot(x1 - x0, y1 - y0) / 2 + 2;

    c.translate((x0 + x1) / 2, (y0 + y1) / 2);
    c.rotate(ang);
    c.strokeStyle = col;
    c.lineWidth = lw;
    c.globalAlpha = alpha;
    c.beginPath();

    for (let y = -r; y <= r; y += sp) {
        c.moveTo(-r, y);
        c.lineTo(r, y);
    }

    c.stroke();
    c.restore();
}

export function hslToRgb(h: number, s: number, l: number): [number, number, number] {
    h /= 360;

    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;

    const p = 2 * l - q;

    const f = (t: number) => {
        if (t < 0) t += 1;

        if (t > 1) t -= 1;

        return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p;
    };

    return [(f(h + 1 / 3) * 255) | 0, (f(h) * 255) | 0, (f(h - 1 / 3) * 255) | 0];
}

export const hash2 = (x: number, y: number, k = 0): number => {
    const s = Math.sin(x * 12.9898 + y * 78.233 + k * 37.719) * 43758.5453;

    return s - Math.floor(s);
};

export function patMatrix(tx: number, ty: number, deg: number, scale: number): DOMMatrix2DInit {
    const r = (deg * Math.PI) / 180;

    return { a: Math.cos(r) * scale, b: Math.sin(r) * scale, c: -Math.sin(r) * scale, d: Math.cos(r) * scale, e: tx, f: ty };
}
