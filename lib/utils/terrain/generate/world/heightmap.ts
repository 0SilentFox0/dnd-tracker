import { clamp } from '@/lib/utils/common/clamp';
import { mulberry32, type Rng } from '@/lib/utils/common/rng';
import type { WorldParams } from '@/lib/utils/terrain/generate/world/params';

export const SEA_LEVEL = 0.5;

export interface Grid {
    w: number;
    h: number;
}

function hash2(x: number, y: number, seed: number): number {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177);

    h = Math.imul(h ^ (h >>> 13), 1274126177);

    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function valueNoise(seed: number) {
    return (x: number, y: number): number => {
        const xi = Math.floor(x);

        const yi = Math.floor(y);

        const fx = x - xi;

        const fy = y - yi;

        const u = fx * fx * (3 - 2 * fx);

        const v = fy * fy * (3 - 2 * fy);

        const a = hash2(xi, yi, seed);

        const b = hash2(xi + 1, yi, seed);

        const c = hash2(xi, yi + 1, seed);

        const d = hash2(xi + 1, yi + 1, seed);

        return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    };
}

export function fbm(
    noise: (x: number, y: number) => number,
    x: number,
    y: number,
    octaves: number,
    persistence: number
): number {
    let sum = 0;

    let amp = 1;

    let norm = 0;

    let f = 1;

    for (let o = 0; o < octaves; o++) {
        sum += amp * noise(x * f + o * 17.3, y * f - o * 9.1);
        norm += amp;
        amp *= persistence;
        f *= 2;
    }

    return sum / norm;
}

interface Blob {
    x: number;
    y: number;
    rx: number;
    ry: number;
}

function blobs(p: WorldParams, rnd: Rng, scale: number): Blob[] {
    const reach = 0.7 + p.landFraction * 1.1;

    const place = (n: number, r: number, spread: number): Blob[] =>
        Array.from({ length: n }, () => ({
            x: 0.5 + (rnd() - 0.5) * spread,
            y: 0.5 + (rnd() - 0.5) * spread,
            rx: r * (0.7 + rnd() * 0.6),
            ry: r * (0.7 + rnd() * 0.6),
        }));

    // Same land area at every scale, split into `scale` times more, smaller landmasses.
    const shrink = 1 / Math.sqrt(scale);

    const main = (() => {
        switch (p.relief) {
            case 'islands':
                return place(p.continents * 7 * scale, 0.07 * reach * shrink, 0.8);
            case 'pangea':
                return place(3 * scale, 0.2 * reach * shrink, 0.25 + 0.1 * (scale - 1));
            case 'rift':
                return place((p.continents + 1) * scale, 0.2 * reach * shrink, 0.7);
            default:
                return place(p.continents * scale, (0.3 / Math.sqrt(p.continents * scale)) * reach, 0.7);
        }
    })();

    // Archipelagos around the main landmasses; no rng is drawn at scale 1.
    const islets = place(scale > 1 ? 6 * (scale - 1) : 0, 0.035 * reach, 0.9);

    return [...main, ...islets];
}

export interface HeightResult {
    heights: Float32Array;
    volcano: Float32Array;
}

export function generateHeights(p: WorldParams, grid: Grid, seed: number, worldScale = 1): HeightResult {
    const rnd = mulberry32(seed);

    const noise = valueNoise(seed);

    const warp = valueNoise(seed + 101);

    const ridge = valueNoise(seed + 202);

    const riftNoise = valueNoise(seed + 303);

    const edgeNoise = valueNoise(seed + 404);

    const list = blobs(p, rnd, worldScale);

    const aspect = grid.w / grid.h;

    const riftAngle = rnd() * Math.PI;

    const riftOff = (rnd() - 0.5) * 0.3;

    const volcanoes = p.volcanoes
        ? Array.from({ length: (1 + Math.floor(rnd() * 3)) * worldScale }, () => ({
              x: 0.2 + rnd() * 0.6,
              y: 0.2 + rnd() * 0.6,
              r: (0.025 + rnd() * 0.025) / Math.sqrt(worldScale),
          }))
        : [];

    const detail = 1 + (worldScale - 1) * 0.5;

    const heights = new Float32Array(grid.w * grid.h);

    const volcano = new Float32Array(grid.w * grid.h);

    for (let gy = 0; gy < grid.h; gy++) {
        for (let gx = 0; gx < grid.w; gx++) {
            const nx = gx / grid.w;

            const ny = gy / grid.h;

            const wx = nx + (warp(nx * 3, ny * 3) - 0.5) * 0.18;

            const wy = ny + (warp(nx * 3 + 40, ny * 3 + 40) - 0.5) * 0.18;

            let c = 0;

            for (const b of list) {
                const dx = ((wx - b.x) * aspect) / b.rx;

                const dy = (wy - b.y) / b.ry;

                c = Math.max(c, Math.exp(-(dx * dx + dy * dy) * 1.4));
            }

            if (p.relief === 'rift') {
                const d =
                    Math.abs((nx - 0.5) * Math.cos(riftAngle) + (ny - 0.5) * Math.sin(riftAngle) - riftOff) +
                    (fbm(riftNoise, nx * 3, ny * 3, 2, 0.5) - 0.5) * 0.24;

                const width = 0.03 + 0.04 * riftNoise(nx * 5 + 60, ny * 5 + 60);

                c *= clamp(d / width, 0, 1);
            }

            const base = fbm(noise, nx * 6 * detail, ny * 6 * detail, p.octaves, p.persistence);

            const mount = 1 - Math.abs(2 * fbm(ridge, nx * 5, ny * 5, 4, 0.5) - 1);

            let h = 0.5 - 0.2 + 0.5 * c + (base - 0.5) * 0.45 + mount * mount * 0.3 * c * c;

            for (const v of volcanoes) {
                const d = Math.hypot((nx - v.x) * aspect, ny - v.y) / v.r;

                if (d < 1) {
                    const cone = (1 - d) * 0.3;

                    h = Math.max(h, 0.6 + cone * 0.8);
                    volcano[gy * grid.w + gx] = Math.max(volcano[gy * grid.w + gx], d < 0.55 ? 1 : 0);
                }
            }

            const ex = Math.abs(nx - 0.5) * 2;

            const ey = Math.abs(ny - 0.5) * 2;

            const ring = Math.max(ex, ey) + (fbm(edgeNoise, nx * 4, ny * 4, 3, 0.5) - 0.5) * 0.25;

            h -= Math.pow(clamp(ring, 0, 1), 3) * 0.38;

            const warpedEdge = Math.min(nx, ny, 1 - nx, 1 - ny) + (edgeNoise(nx * 9 + 30, ny * 9 + 30) - 0.5) * 0.02;

            h = Math.min(h, SEA_LEVEL - 0.1 + clamp(warpedEdge / 0.03, 0, 1) * 0.25);

            heights[gy * grid.w + gx] = clamp(h, 0, 1);
        }
    }

    return { heights, volcano };
}
