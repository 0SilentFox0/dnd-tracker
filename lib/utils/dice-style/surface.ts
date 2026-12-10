import { luminance, normalizeHexColor } from '@/lib/theme/contrast-text-color';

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
