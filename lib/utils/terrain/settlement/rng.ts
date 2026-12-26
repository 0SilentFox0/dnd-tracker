import { bilerp } from '@/lib/utils/common/geometry/bilerp';
import { smoothUnit } from '@/lib/utils/common/geometry/easing';
import { mulberry32 } from '@/lib/utils/common/rng';

export { mulberry32 };

export function hashSeed(s: string): number {
    let h = 1779033703 ^ s.length;

    for (let i = 0; i < s.length; i++) {
        h = Math.imul(h ^ s.charCodeAt(i), 3432918353);
        h = (h << 13) | (h >>> 19);
    }

    h = Math.imul(h ^ (h >>> 16), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909);

    return (h ^ (h >>> 16)) >>> 0;
}

/** The stream of one item: what is drawn before it does not move its dots. */
export const itemRnd = (s: { seedKey: string }, kind: string, id: number | string) => mulberry32(hashSeed(`${kind}${id}/${s.seedKey}`));

export interface ProtoNoise {
    (x: number, y: number): number;
    fbm(x: number, y: number, o?: number): number;
}

export function makeNoise(r: () => number): ProtoNoise {
    const P = new Float32Array(4096);

    for (let i = 0; i < 4096; i++) P[i] = r();

    const n = ((x: number, y: number) => {
        const xi = Math.floor(x);

        const yi = Math.floor(y);

        const g = (a: number, b: number) => P[((b & 63) << 6) | (a & 63)];

        return bilerp(g(xi, yi), g(xi + 1, yi), g(xi, yi + 1), g(xi + 1, yi + 1), smoothUnit(x - xi), smoothUnit(y - yi));
    }) as ProtoNoise;

    n.fbm = (x, y, o = 4) => {
        let a = 0.5;

        let s = 0;

        let f = 1;

        let t = 0;

        for (let i = 0; i < o; i++) {
            s += a * n(x * f, y * f);
            t += a;
            a *= 0.5;
            f *= 2;
        }

        return s / t;
    };

    return n;
}
