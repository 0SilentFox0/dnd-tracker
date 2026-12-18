import { clamp } from '@/lib/utils/common/clamp';
import { mulberry32, type Rng } from '@/lib/utils/common/rng';
import type { WorldParams } from '@/lib/utils/terrain/generate/world/params';

export const SEA_LEVEL = 0.5;

const smooth = (a: number, b: number, x: number) => {
    const t = clamp((x - a) / (b - a), 0, 1);

    return t * t * (3 - 2 * t);
};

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

// Blob radii are scaled so the land edge (c ~ 0.5) lands near the nominal radius.
const REACH = 1.45;

const ROCK_LINE = 0.9;

const ROCK_SHARE = 0.065;

// Land fraction of the whole map per world scale; landFraction picks the point inside the band.
const LAND_TARGET: Record<number, [number, number]> = {
    1: [0.42, 0.54],
    2: [0.41, 0.47],
    3: [0.4, 0.47],
    4: [0.34, 0.41],
};

function blobs(p: WorldParams, rnd: Rng, scale: number, aspect: number): Blob[] {
    const jitter = (a: number) => (rnd() - 0.5) * 2 * a;

    const cluster = (cx: number, cy: number, r: number, n: number, spread = 0.4): Blob[] =>
        Array.from({ length: n }, () => {
            const ang = rnd() * Math.PI * 2;

            const d = r * spread * Math.sqrt(rnd());

            const br = r * (0.5 + rnd() * 0.3) * REACH;

            const e = 0.75 + rnd() * 0.5;

            return { x: cx + (Math.cos(ang) * d) / aspect, y: cy + Math.sin(ang) * d, rx: br * e, ry: br / e };
        });

    const islet = (x: number, y: number, r: number): Blob => ({ x, y, rx: r * REACH, ry: r * REACH });

    // `clear` keeps islets out of the main landmass so they stay separate islands.
    const scatter = (n: number, rMin: number, rMax: number, clear = 0): Blob[] =>
        Array.from({ length: n }, () => {
            let x = 0.5;

            let y = 0.5;

            for (let t = 0; t < 30; t++) {
                x = 0.12 + rnd() * 0.76;
                y = 0.12 + rnd() * 0.76;

                if (Math.hypot((x - 0.5) * aspect, y - 0.5) >= clear) break;
            }

            return islet(x, y, rMin + rnd() * (rMax - rMin));
        });

    const chain = (x0: number, y0: number, x1: number, y1: number, n: number): Blob[] =>
        Array.from({ length: n }, (_, i) => {
            const t = (i + 0.5) / n;

            return islet(x0 + (x1 - x0) * t + jitter(0.02), y0 + (y1 - y0) * t + jitter(0.03), 0.022 + rnd() * 0.015);
        });

    const more = p.relief === 'islands' ? 2 : 1;

    switch (scale) {
        case 2:
            return [
                ...cluster(0.5 + jitter(0.08), 0.5 + jitter(0.08), 0.28, 6, 0.3),
                ...scatter(3 + Math.floor(rnd() * 4), 0.04, 0.07, 0.5),
            ];
        case 3: {
            const flip = rnd() < 0.5 ? 1 : -1;

            return [
                ...cluster(0.5 - flip * 0.2 + jitter(0.04), 0.5 + jitter(0.1), 0.25, 6),
                ...cluster(0.5 + flip * 0.22 + jitter(0.04), 0.5 + jitter(0.1), 0.18, 5),
                ...scatter(10 * more, 0.025, 0.045),
                ...chain(0.4, 0.15 + jitter(0.03), 0.62, 0.85 + jitter(0.03), 5),
            ];
        }
        case 4: {
            const centers: Array<[number, number]> = [
                [0.23, 0.27],
                [0.77, 0.27],
                [0.23, 0.73],
                [0.77, 0.73],
            ];

            return [
                ...centers.flatMap(([cx, cy]) => cluster(cx + jitter(0.02), cy + jitter(0.02), 0.15 + rnd() * 0.015, 5)),
                ...chain(0.5, 0.22, 0.5, 0.78, 7),
                ...scatter(5 * more, 0.02, 0.035),
            ];
        }
        default:
            return [
                ...cluster(0.5 + jitter(0.06), 0.5 + jitter(0.06), 0.27 + rnd() * 0.04, 4 + Math.floor(rnd() * 5), 0.25 + rnd() * 0.3),
                ...scatter((1 + Math.floor(rnd() * 5)) * more, 0.025, 0.045),
            ];
    }
}

function landTarget(p: WorldParams, scale: number): number {
    const [lo, hi] = LAND_TARGET[scale] ?? LAND_TARGET[1];

    return lo + clamp((p.landFraction - 0.25) / 0.45, 0, 1) * (hi - lo);
}

// Shifts heights so the share of land cells hits `target`; the border cap stays a hard ceiling.
function calibrateLand(heights: Float32Array, caps: Float32Array, target: number): void {
    const landShare = (off: number) => {
        let n = 0;

        for (let i = 0; i < heights.length; i++) if (Math.min(heights[i] + off, caps[i]) > SEA_LEVEL) n++;

        return n / heights.length;
    };

    let lo = -0.5;

    let hi = 0.5;

    for (let i = 0; i < 24; i++) {
        const mid = (lo + hi) / 2;

        if (landShare(mid) < target) lo = mid;
        else hi = mid;
    }

    const off = (lo + hi) / 2;

    for (let i = 0; i < heights.length; i++) heights[i] = Math.min(heights[i] + off, caps[i]);

    // Monotone remap so only the top ROCK_SHARE of land clears the rock line, whatever the landmass layout.
    const land = Array.from(heights).filter((v) => v > SEA_LEVEL).sort((a, b) => a - b);

    if (land.length === 0) {
        heights.forEach((v, i) => (heights[i] = clamp(v, 0, 1)));

        return;
    }

    const q = land[Math.floor(land.length * (1 - ROCK_SHARE))];

    const top = land[land.length - 1];

    for (let i = 0; i < heights.length; i++) {
        const v = heights[i];

        if (v <= SEA_LEVEL) {
            heights[i] = Math.max(0, v);

            continue;
        }

        heights[i] = v <= q ? SEA_LEVEL + ((v - SEA_LEVEL) / (q - SEA_LEVEL)) * (ROCK_LINE - SEA_LEVEL) : ROCK_LINE + ((v - q) / Math.max(1e-6, top - q)) * (1 - ROCK_LINE);
    }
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

    const aspect = grid.w / grid.h;

    const list = blobs(p, rnd, worldScale, aspect);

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

    const caps = new Float32Array(grid.w * grid.h);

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

                c = Math.max(c, Math.max(0, 1 - (dx * dx + dy * dy) * 0.8));
            }

            if (p.relief === 'rift') {
                const d =
                    Math.abs((nx - 0.5) * Math.cos(riftAngle) + (ny - 0.5) * Math.sin(riftAngle) - riftOff) +
                    (fbm(riftNoise, nx * 3, ny * 3, 2, 0.5) - 0.5) * 0.24;

                const width = 0.03 + 0.04 * riftNoise(nx * 5 + 60, ny * 5 + 60);

                const along = Math.abs((nx - 0.5) * Math.sin(riftAngle) - (ny - 0.5) * Math.cos(riftAngle));

                const strength = 1 - smooth(0.1, 0.3, along);

                c *= 1 - strength * (1 - clamp(d / width, 0, 1));
            }

            const base = fbm(noise, nx * 6 * detail, ny * 6 * detail, p.octaves, p.persistence);

            const mount = 1 - Math.abs(2 * fbm(ridge, nx * 5, ny * 5, 4, 0.5) - 1);

            // Flatten the blob core so peaks come from ridges, not from the landmass shape.
            const core = c < 0.6 ? c : 0.6 + (c - 0.6) * 0.45;

            let h = 0.5 - 0.4 + 0.75 * core + (base - 0.5) * 0.45 + mount * mount * 0.3 * c * c;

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

            h -= Math.pow(clamp((ring - 0.7) / 0.3, 0, 1), 2) * 0.5;

            const warpedEdge = Math.min(nx, ny, 1 - nx, 1 - ny) + (edgeNoise(nx * 9 + 30, ny * 9 + 30) - 0.5) * 0.02;

            const cap = warpedEdge >= 0.03 ? Infinity : SEA_LEVEL - 0.1 + clamp(warpedEdge / 0.03, 0, 1) * 0.6;

            caps[gy * grid.w + gx] = cap;
            heights[gy * grid.w + gx] = Math.min(h, cap);
        }
    }

    calibrateLand(heights, caps, landTarget(p, worldScale));

    return { heights, volcano };
}
