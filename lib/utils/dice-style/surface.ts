import { luminance, normalizeHexColor } from '@/lib/theme/contrast-text-color';
import { clamp } from '@/lib/utils/common/clamp';

export function mulberry32(seed: number) {
    let a = seed >>> 0;

    return () => {
        a = (a + 0x6d2b79f5) >>> 0;

        let t = a;

        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);

        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export function hashString(text: string): number {
    let h = 2166136261;

    for (let i = 0; i < text.length; i++) {
        h ^= text.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }

    return h >>> 0;
}

function lattice(ix: number, iy: number, seed: number): number {
    let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ seed;

    h = Math.imul(h ^ (h >>> 13), 1274126177);

    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const smooth = (t: number) => t * t * (3 - 2 * t);

export function valueNoise(x: number, y: number, seed: number): number {
    const ix = Math.floor(x);

    const iy = Math.floor(y);

    const fx = smooth(x - ix);

    const fy = smooth(y - iy);

    const top =
        lattice(ix, iy, seed) * (1 - fx) + lattice(ix + 1, iy, seed) * fx;

    const bottom =
        lattice(ix, iy + 1, seed) * (1 - fx) +
        lattice(ix + 1, iy + 1, seed) * fx;

    return top * (1 - fy) + bottom * fy;
}

export function fbm(x: number, y: number, seed: number, octaves: number) {
    let sum = 0;

    let amp = 0.5;

    let freq = 1;

    let norm = 0;

    for (let o = 0; o < octaves; o++) {
        sum += amp * valueNoise(x * freq, y * freq, seed + o * 101);
        norm += amp;
        amp /= 2;
        freq *= 2;
    }

    return sum / norm;
}

export interface HeightFieldOptions {
    seed: number;
    frequency: number;
    octaves: number;
    contrast: number;
}

/** Grayscale height values in 0..255, centred on 128. */
export function heightField(
    width: number,
    height: number,
    { seed, frequency, octaves, contrast }: HeightFieldOptions
): Uint8ClampedArray {
    const out = new Uint8ClampedArray(width * height);

    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const n = fbm(
                (x / width) * frequency,
                (y / height) * frequency,
                seed,
                octaves
            );

            out[y * width + x] = 128 + (n - 0.5) * 255 * contrast;
        }
    }

    return out;
}

export function crackPath(
    rand: () => number,
    width: number,
    height: number,
    steps = 9
): Array<[number, number]> {
    let x = rand() * width;

    let y = rand() * height;

    let angle = rand() * Math.PI * 2;

    const step = Math.min(width, height) * 0.06;

    const points: Array<[number, number]> = [[x, y]];

    for (let i = 0; i < steps; i++) {
        angle += (rand() - 0.5) * 1.1;
        x += Math.cos(angle) * step;
        y += Math.sin(angle) * step;
        points.push([x, y]);
    }

    return points;
}

const EMISSIVE_MIN_LUMINANCE = 0.3;

export function emissiveStrength(ink: string): number {
    const l = luminance(normalizeHexColor(ink));

    if (l < EMISSIVE_MIN_LUMINANCE) return 0;

    return 0.2 + 0.15 * Math.min(1, l);
}

export type SurfaceKind = 'wood' | 'marble' | 'nebula';

type Rgb = [number, number, number];

const WHITE: Rgb = [255, 255, 255];

const parseRgb = (hex: string): Rgb => {
    const value = /^#[\da-f]{6}$/i.test(hex) ? hex : '#888888';

    return [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16)) as Rgb;
};

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
];

const scale = (c: Rgb, k: number): Rgb => [c[0] * k, c[1] * k, c[2] * k];

const edge = (lo: number, hi: number, x: number) => {
    const t = clamp((x - lo) / (hi - lo), 0, 1);

    return t * t * (3 - 2 * t);
};

const ridge = (n: number, sharpness: number) =>
    Math.pow(1 - Math.abs(2 * n - 1), sharpness);

interface SurfaceKindDef {
    stride: number;
    field: (u: number, v: number, seed: number, out: number[]) => number;
    shade: (base: Rgb) => (f: Uint8ClampedArray, o: number) => Rgb;
}

const unit = (n: number) => n / 255;

const KINDS: Record<SurfaceKind, SurfaceKindDef> = {
    wood: {
        stride: 1,
        field(u, v, seed, out) {
            const warp = fbm(u * 3, v * 3, seed, 3);

            const flow = fbm(u * 1.4, v * 20, seed + 7, 3);

            const t = (v + u * 0.1) * 20 + warp * 7 + flow * 2.4;

            const ring = Math.pow(0.5 + 0.5 * Math.sin(t * Math.PI * 2), 2.2);

            const streak = fbm(u * 2, v * 90, seed + 3, 2);

            out[0] = clamp(ring * 0.7 + (0.5 - streak) * 0.5, 0, 1);

            return 128 - ring * 38 + (streak - 0.5) * 36;
        },
        shade(base) {
            const dark = scale(base, 0.5);

            const light = mix(scale(base, 1.12), WHITE, 0.06);

            return (f, o) => mix(light, dark, unit(f[o]));
        },
    },
    marble: {
        stride: 3,
        field(u, v, seed, out) {
            const cloud = fbm(u * 3, v * 3, seed, 4);

            const wx = u * 4 + fbm(u * 2, v * 2, seed + 11, 3) * 2.4;

            const wy = v * 4 + fbm(u * 2 + 5, v * 2 + 9, seed + 13, 3) * 2.4;

            const vein = ridge(fbm(wx, wy, seed + 17, 5), 16);

            const fine = ridge(fbm(wx * 2.3, wy * 2.3, seed + 19, 4), 26) * 0.55;

            const strength = Math.min(1, vein + fine);

            out[0] = cloud;
            out[1] = strength;
            out[2] = fbm(u * 1.5, v * 1.5, seed + 23, 2) > 0.5 ? 1 : 0;

            return 128 + (cloud - 0.5) * 24 - strength * 14;
        },
        shade(base) {
            const pale = mix(base, WHITE, 0.3);

            const deep = scale(base, 0.8);

            const veinLight = mix(base, WHITE, 0.8);

            const veinDark = scale(base, 0.45);

            return (f, o) =>
                mix(
                    mix(deep, pale, edge(0.25, 0.75, unit(f[o]))),
                    f[o + 2] > 127 ? veinLight : veinDark,
                    unit(f[o + 1]) * 0.85
                );
        },
    },
    nebula: {
        stride: 2,
        field(u, v, seed, out) {
            const q = fbm(u * 2.5, v * 2.5, seed, 4);

            const r = fbm(u * 2.5 + q * 3.2 + 1.7, v * 2.5 + q * 3.2 + 9.2, seed + 5, 5);

            out[0] = q;
            out[1] = r;

            return 128 + (r - 0.5) * 30;
        },
        shade(base) {
            const deep = scale(base, 0.22);

            const wisp = mix(base, WHITE, 0.4);

            const mid = scale(base, 0.8);

            return (f, o) => {
                const t = edge(0.35, 0.8, unit(f[o + 1]));

                return mix(
                    mix(deep, mid, edge(0.2, 0.75, unit(f[o]))),
                    wisp,
                    t * t * 0.75
                );
            };
        },
    },
};

const FIELD_CACHE_MAX = 24;

const fieldCache = new Map<string, unknown>();

export const fieldCacheSize = () => fieldCache.size;

export function memoField<T>(key: string, make: () => T): T {
    if (fieldCache.has(key)) {
        const hit = fieldCache.get(key) as T;

        fieldCache.delete(key);
        fieldCache.set(key, hit);

        return hit;
    }

    const value = make();

    fieldCache.set(key, value);

    if (fieldCache.size > FIELD_CACHE_MAX)
        fieldCache.delete(fieldCache.keys().next().value as string);

    return value;
}

export function heightFieldCached(
    width: number,
    height: number,
    opts: HeightFieldOptions
): Uint8ClampedArray {
    return memoField(
        `h|${width}|${height}|${opts.seed}|${opts.frequency}|${opts.octaves}|${opts.contrast}`,
        () => heightField(width, height, opts)
    );
}

export interface SurfaceField {
    stride: number;
    values: Uint8ClampedArray;
    height: Uint8ClampedArray;
}

export function surfaceField(
    kind: SurfaceKind,
    width: number,
    height: number,
    seed: number
): SurfaceField {
    return memoField(`s|${kind}|${width}|${height}|${seed}`, () => {
        const def = KINDS[kind];

        const values = new Uint8ClampedArray(width * height * def.stride);

        const heights = new Uint8ClampedArray(width * height);

        const out = new Array<number>(def.stride).fill(0);

        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const i = y * width + x;

                heights[i] = def.field(x / width, y / height, seed, out);

                for (let k = 0; k < def.stride; k++)
                    values[i * def.stride + k] = out[k] * 255;
            }
        }

        return { stride: def.stride, values, height: heights };
    });
}

/** RGBA albedo and grayscale height for a procedural surface tinted from `baseHex`. */
export function paintSurface(
    kind: SurfaceKind,
    width: number,
    height: number,
    seed: number,
    baseHex: string
): { rgba: Uint8ClampedArray; height: Uint8ClampedArray } {
    const field = surfaceField(kind, width, height, seed);

    const shade = KINDS[kind].shade(parseRgb(baseHex));

    const rgba = new Uint8ClampedArray(width * height * 4);

    for (let i = 0; i < width * height; i++) {
        const color = shade(field.values, i * field.stride);

        rgba[i * 4] = color[0];
        rgba[i * 4 + 1] = color[1];
        rgba[i * 4 + 2] = color[2];
        rgba[i * 4 + 3] = 255;
    }

    return { rgba, height: field.height };
}
