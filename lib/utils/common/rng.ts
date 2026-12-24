export type Rng = () => number;

export function mulberry32(seed: number): Rng {
    let a = seed >>> 0;

    return () => {
        a = (a + 0x6d2b79f5) >>> 0;

        let t = a;

        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);

        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** The `n`-th number (from 1) of `mulberry32(seed)`, without drawing the ones before it. */
export function mulberryAt(seed: number, n: number): number {
    const a = ((seed >>> 0) + Math.imul(n, 0x6d2b79f5)) >>> 0;

    let t = Math.imul(a ^ (a >>> 15), a | 1);

    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);

    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function seedFrom(rng: Rng): number {
    return Math.floor(rng() * 4294967296) >>> 0;
}

export const rngOf = (source: { rng?: Rng } | null | undefined): Rng =>
    source?.rng ?? Math.random;

export interface RewindableRng extends Rng {
    /** Remembers the current position; the returned call goes back to it */
    mark(): () => void;
}

export function rewindable(source: Rng): RewindableRng {
    if ('mark' in source) return source as RewindableRng;

    const tape: number[] = [];

    let at = 0;

    const next = () => {
        if (at === tape.length) tape.push(source());

        return tape[at++];
    };

    return Object.assign(next, {
        mark: () => {
            const from = at;

            return () => {
                at = from;
            };
        },
    });
}

export function randInt(rnd: Rng, n: number): number {
    return Math.floor(rnd() * n);
}

export function pick<T>(rnd: Rng, list: readonly T[]): T {
    return list[randInt(rnd, list.length)];
}

export function shuffled<T>(rnd: Rng, list: readonly T[]): T[] {
    const out = [...list];

    for (let i = out.length - 1; i > 0; i--) {
        const j = randInt(rnd, i + 1);

        [out[i], out[j]] = [out[j], out[i]];
    }

    return out;
}
