import { ATLAS_CARPET } from '@/lib/constants/terrain/atlas';
import { clamp } from '@/lib/utils/common/clamp';
import { mulberry32 } from '@/lib/utils/common/rng';

export interface CarpetLayer {
    field: Float32Array;
    w: number;
    h: number;
    cell: { x: number; y: number };
    lo: number;
    hi: number;
    size: { edge: number; core: number; jitter: number };
    clusterK: number;
    salt: number;
}

export interface CarpetPoint {
    x: number;
    y: number;
    s: number;
    f: 0 | 1;
    d: number;
    roll: number;
}

type Scene = { w: number; h: number };

const smooth = (lo: number, hi: number, v: number) => {
    if (hi <= lo) return v >= hi ? 1 : 0;

    const t = clamp((v - lo) / (hi - lo), 0, 1);

    return t * t * (3 - 2 * t);
};

const hash = (a: number, b: number, c: number, d: number) =>
    (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791) ^ Math.imul(d, 2654435761)) >>> 0;

// Bilinear value noise on a lattice of `step` grid cells, so edge clumps span a few trees.
function clumpNoise(gx: number, gy: number, step: number, salt: number, seed: number): number {
    const u = gx / step;

    const v = gy / step;

    const x0 = Math.floor(u);

    const y0 = Math.floor(v);

    const lat = (ix: number, iy: number) => mulberry32(hash(ix, iy, salt, seed))();

    const tx = smooth(0, 1, u - x0);

    const ty = smooth(0, 1, v - y0);

    const top = lat(x0, y0) * (1 - tx) + lat(x0 + 1, y0) * tx;

    const bot = lat(x0, y0 + 1) * (1 - tx) + lat(x0 + 1, y0 + 1) * tx;

    return top * (1 - ty) + bot * ty;
}

function sampleField(l: CarpetLayer, scene: Scene, x: number, y: number): number {
    const mx = clamp(Math.floor((x / scene.w) * l.w), 0, l.w - 1);

    const my = clamp(Math.floor((y / scene.h) * l.h), 0, l.h - 1);

    const v = l.field[my * l.w + mx];

    return Number.isFinite(v) ? v : 0;
}

export function carpetScatter(layer: CarpetLayer, scene: Scene, seed: number): CarpetPoint[] {
    const { cell, lo, hi, size } = layer;

    const out: CarpetPoint[] = [];

    if (!(cell.x > 0) || !(cell.y > 0) || layer.w < 1 || layer.h < 1) return out;

    const nx = Math.ceil(scene.w / cell.x) + 1;

    const ny = Math.ceil(scene.h / cell.y) + 1;

    for (let gy = 0; gy < ny; gy++) {
        for (let gx = 0; gx < nx; gx++) {
            const rng = mulberry32(hash(gx, gy, layer.salt, seed));

            const x = (gx + 0.5 * (gy & 1) + (rng() * 2 - 1) * ATLAS_CARPET.jitter) * cell.x;

            const y = (gy + (rng() * 2 - 1) * ATLAS_CARPET.jitter) * cell.y;

            const roll = rng();

            const sizeRoll = rng();

            const flip = rng() < 0.5 ? 1 : 0;

            if (x < 0 || y < 0 || x >= scene.w || y >= scene.h) continue;

            const d = sampleField(layer, scene, x, y);

            const t = smooth(lo, hi, d);

            if (t <= 0) continue;

            const clump = layer.clusterK > 0
                ? 1 - layer.clusterK * (1 - t) * (1 - clumpNoise(gx, gy, ATLAS_CARPET.clusterCells, layer.salt, seed))
                : 1;

            if (rng() >= t * clump) continue;

            out.push({
                x,
                y,
                s: (size.edge + (size.core - size.edge) * t) * (1 + (sizeRoll * 2 - 1) * size.jitter),
                f: flip,
                d,
                roll,
            });
        }
    }

    return out;
}

// Cell multiplier that keeps the expected stamp count under `max`; computed before scattering so the result stays deterministic.
export function carpetBudget(layers: CarpetLayer[], scene: Scene, max: number): number {
    let n = 0;

    for (const l of layers) {
        if (!(l.cell.x > 0) || !(l.cell.y > 0) || l.field.length === 0) continue;

        let sum = 0;

        for (let i = 0; i < l.field.length; i++) sum += smooth(l.lo, l.hi, l.field[i]);

        n += ((scene.w * scene.h) / (l.cell.x * l.cell.y)) * (sum / l.field.length);
    }

    return n > max ? Math.sqrt(n / max) : 1;
}
