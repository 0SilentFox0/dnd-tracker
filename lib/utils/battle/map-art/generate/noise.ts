import { bilerp } from '@/lib/utils/common/geometry/bilerp';
import { smoothUnit } from '@/lib/utils/common/geometry/easing';

const hash = (ix: number, iy: number, seed: number): number => {
    let h = Math.imul(ix | 0, 0x27d4eb2d) ^ Math.imul(iy | 0, 0x165667b1) ^ seed;

    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
    h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
    h ^= h >>> 15;

    return (h >>> 0) / 4294967296;
};

function octave(seed: number, x: number, y: number, scale: number): number {
    const fx = x / scale;

    const fy = y / scale;

    const ix = Math.floor(fx);

    const iy = Math.floor(fy);

    return bilerp(
        hash(ix, iy, seed),
        hash(ix + 1, iy, seed),
        hash(ix, iy + 1, seed),
        hash(ix + 1, iy + 1, seed),
        smoothUnit(fx - ix),
        smoothUnit(fy - iy)
    );
}

const EXTRA_WEIGHT = 0.25;

/** 2 octaves reproduces the original field; every extra octave halves the feature size and keeps the mean. */
export function makeNoise(seed: number, octaves = 2): (x: number, y: number) => number {
    const s = seed >>> 0;

    const s2 = (s ^ 0x9e3779b9) >>> 0;

    const extra = Array.from({ length: Math.max(0, Math.round(octaves) - 2) }, (_, i) => ({
        seed: (s ^ Math.imul(i + 3, 0x85ebca6b)) >>> 0,
        scale: 2 / 2 ** i,
    }));

    return (x, y) => {
        let v = 0.7 * octave(s, x, y, 8) + 0.3 * octave(s2, x, y, 4);

        for (const o of extra) v = v * (1 - EXTRA_WEIGHT) + EXTRA_WEIGHT * octave(o.seed, x, y, o.scale);

        return v;
    };
}
