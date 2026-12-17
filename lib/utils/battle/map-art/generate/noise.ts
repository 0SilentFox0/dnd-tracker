const hash = (ix: number, iy: number, seed: number): number => {
    let h = Math.imul(ix | 0, 0x27d4eb2d) ^ Math.imul(iy | 0, 0x165667b1) ^ seed;

    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
    h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
    h ^= h >>> 15;

    return (h >>> 0) / 4294967296;
};

const smooth = (t: number): number => t * t * (3 - 2 * t);

function octave(seed: number, x: number, y: number, scale: number): number {
    const fx = x / scale;

    const fy = y / scale;

    const ix = Math.floor(fx);

    const iy = Math.floor(fy);

    const tx = smooth(fx - ix);

    const ty = smooth(fy - iy);

    const top = hash(ix, iy, seed) * (1 - tx) + hash(ix + 1, iy, seed) * tx;

    const bottom =
        hash(ix, iy + 1, seed) * (1 - tx) + hash(ix + 1, iy + 1, seed) * tx;

    return top * (1 - ty) + bottom * ty;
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
