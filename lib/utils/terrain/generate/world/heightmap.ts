import { clamp } from '@/lib/utils/common/clamp';
import { smoothstep } from '@/lib/utils/common/geometry/easing';
import { mulberry32, type Rng } from '@/lib/utils/common/rng';
import { columnNoise, columnsOf } from '@/lib/utils/terrain/generate/world/noise';
import type { WorldParams } from '@/lib/utils/terrain/generate/world/params';

export const SEA_LEVEL = 0.5;

export interface Grid {
    w: number;
    h: number;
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
    const land = heights.filter((v) => v > SEA_LEVEL).sort();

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

interface Volcano {
    x: number;
    y: number;
    r: number;
}

const placeVolcanoes = (p: WorldParams, rnd: Rng, worldScale: number): Volcano[] =>
    p.volcanoes
        ? Array.from({ length: (1 + Math.floor(rnd() * 3)) * worldScale }, () => ({
              x: 0.2 + rnd() * 0.6,
              y: 0.2 + rnd() * 0.6,
              r: (0.025 + rnd() * 0.025) / Math.sqrt(worldScale),
          }))
        : [];

/** Noise of the heights, all of it moved to a row at once. */
function heightNoises(p: WorldParams, w: number, seed: number, detail: number) {
    const noise = (salt: number, octaves: number, persistence: number, at: (nx: number) => number) =>
        columnNoise(seed + salt, { octaves, persistence }, columnsOf(w, (gx) => at(gx / w)));

    const noises = {
        warpX: noise(101, 1, 1, (nx) => nx * 3),
        warpY: noise(101, 1, 1, (nx) => nx * 3 + 40),
        base: noise(0, p.octaves, p.persistence, (nx) => nx * 6 * detail),
        ridge: noise(202, 4, 0.5, (nx) => nx * 5),
        riftEdge: noise(303, 2, 0.5, (nx) => nx * 3),
        riftWidth: noise(303, 1, 1, (nx) => nx * 5 + 60),
        ring: noise(404, 3, 0.5, (nx) => nx * 4),
        edge: noise(404, 1, 1, (nx) => nx * 9 + 30),
    };

    return {
        ...noises,
        row(ny: number) {
            noises.warpX.row(ny * 3);
            noises.warpY.row(ny * 3 + 40);
            noises.base.row(ny * 6 * detail);
            noises.ridge.row(ny * 5);
            noises.riftEdge.row(ny * 3);
            noises.riftWidth.row(ny * 5 + 60);
            noises.ring.row(ny * 4);
            noises.edge.row(ny * 9 + 30);
        },
    };
}

type HeightNoises = ReturnType<typeof heightNoises>;

/** Share of the land the rift leaves at a point: 0 in the middle of it. */
function riftCut(rnd: Rng, noise: HeightNoises): (gx: number, nx: number, ny: number) => number {
    const angle = rnd() * Math.PI;

    const off = (rnd() - 0.5) * 0.3;

    const cos = Math.cos(angle);

    const sin = Math.sin(angle);

    return (gx, nx, ny) => {
        const d = Math.abs((nx - 0.5) * cos + (ny - 0.5) * sin - off) + (noise.riftEdge.at(gx) - 0.5) * 0.24;

        const width = 0.03 + 0.04 * noise.riftWidth.at(gx);

        const along = Math.abs((nx - 0.5) * sin - (ny - 0.5) * cos);

        const strength = 1 - smoothstep(0.1, 0.3, along);

        return 1 - strength * (1 - clamp(d / width, 0, 1));
    };
}

/** The border of the map: the land sinks towards it and never climbs over the cap there. */
function borderOf({ ring, edge }: HeightNoises, gx: number, nx: number, ny: number): { sink: number; cap: number } {
    const outward = Math.max(Math.abs(nx - 0.5) * 2, Math.abs(ny - 0.5) * 2) + (ring.at(gx) - 0.5) * 0.25;

    const inward = Math.min(nx, ny, 1 - nx, 1 - ny) + (edge.at(gx) - 0.5) * 0.02;

    return {
        sink: Math.pow(clamp((outward - 0.7) / 0.3, 0, 1), 2) * 0.5,
        cap: inward >= 0.03 ? Infinity : SEA_LEVEL - 0.1 + clamp(inward / 0.03, 0, 1) * 0.6,
    };
}

export function generateHeights(p: WorldParams, grid: Grid, seed: number, worldScale = 1): HeightResult {
    const rnd = mulberry32(seed);

    const aspect = grid.w / grid.h;

    const noise = heightNoises(p, grid.w, seed, 1 + (worldScale - 1) * 0.5);

    const list = blobs(p, rnd, worldScale, aspect);

    const cut = riftCut(rnd, noise);

    const volcanoes = placeVolcanoes(p, rnd, worldScale);

    const heights = new Float32Array(grid.w * grid.h);

    const volcano = new Float32Array(grid.w * grid.h);

    const caps = new Float32Array(grid.w * grid.h);

    const rift = p.relief === 'rift';

    for (let gy = 0; gy < grid.h; gy++) {
        const ny = gy / grid.h;

        noise.row(ny);

        const cones = volcanoes.filter((v) => Math.abs(ny - v.y) < v.r);

        for (let gx = 0; gx < grid.w; gx++) {
            const i = gy * grid.w + gx;

            const nx = gx / grid.w;

            const wx = nx + (noise.warpX.at(gx) - 0.5) * 0.18;

            const wy = ny + (noise.warpY.at(gx) - 0.5) * 0.18;

            let c = 0;

            for (const b of list) {
                const dx = ((wx - b.x) * aspect) / b.rx;

                const dy = (wy - b.y) / b.ry;

                const inside = 1 - (dx * dx + dy * dy) * 0.8;

                if (inside > c) c = inside;
            }

            if (rift) c *= cut(gx, nx, ny);

            const mount = 1 - Math.abs(2 * noise.ridge.at(gx) - 1);

            // Flatten the blob core so peaks come from ridges, not from the landmass shape.
            const core = c < 0.6 ? c : 0.6 + (c - 0.6) * 0.45;

            let h = 0.5 - 0.4 + 0.75 * core + (noise.base.at(gx) - 0.5) * 0.45 + mount * mount * 0.3 * c * c;

            for (const v of cones) {
                const d = Math.hypot((nx - v.x) * aspect, ny - v.y) / v.r;

                if (d < 1) {
                    const cone = (1 - d) * 0.3;

                    h = Math.max(h, 0.6 + cone * 0.8);
                    volcano[i] = Math.max(volcano[i], d < 0.55 ? 1 : 0);
                }
            }

            const { sink, cap } = borderOf(noise, gx, nx, ny);

            caps[i] = cap;
            heights[i] = Math.min(h - sink, cap);
        }
    }

    calibrateLand(heights, caps, landTarget(p, worldScale));

    return { heights, volcano };
}
