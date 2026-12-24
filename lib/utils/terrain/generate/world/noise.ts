import { smoothUnit } from '@/lib/utils/common/easing';

function hash2(x: number, y: number, seed: number): number {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177);

    h = Math.imul(h ^ (h >>> 13), 1274126177);

    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const OFFSET_X = 17.3;

const OFFSET_Y = -9.1;

/** Numbers kept per octave: the cell, its corner blend and the row. */
const STRIDE = 8;

const [CELL, CORNER, ALONG, DOWN, BOTH, EASE_Y] = [0, 1, 2, 3, 4, 5];

export interface RowNoise {
    row(y: number): void;
    at(x: number): number;
}

/**
 * Value noise in octaves, 0..1, read along rows: `row(y)`, then `at(x)`. The corners of a lattice cell are hashed when the
 * walk enters it, so neighbouring points cost no hash. Changing a single operation here changes every map made from a seed.
 */
export function rowNoise(seed: number, octaves: number, persistence: number): RowNoise {
    const amps = new Float64Array(octaves);

    let norm = 0;

    for (let o = 0, amp = 1; o < octaves; o++, amp *= persistence) {
        amps[o] = amp;
        norm += amp;
    }

    const state = new Float64Array(octaves * STRIDE);

    const rows = new Int32Array(octaves);

    let started = false;

    function enter(at: number, xi: number, yi: number): void {
        const a = hash2(xi, yi, seed);

        const b = hash2(xi + 1, yi, seed);

        const c = hash2(xi, yi + 1, seed);

        const d = hash2(xi + 1, yi + 1, seed);

        state[at + CELL] = xi;
        state[at + CORNER] = a;
        state[at + ALONG] = b - a;
        state[at + DOWN] = c - a;
        state[at + BOTH] = a - b - c + d;
    }

    return {
        row(y) {
            for (let o = 0, f = 1; o < octaves; o++, f *= 2) {
                const oy = y * f + o * OFFSET_Y;

                const yi = Math.floor(oy);

                const at = o * STRIDE;

                if (!started || rows[o] !== yi) state[at + CELL] = NaN;

                rows[o] = yi;
                state[at + EASE_Y] = smoothUnit(oy - yi);
            }

            started = true;
        },
        at(x) {
            let sum = 0;

            for (let o = 0, f = 1; o < octaves; o++, f *= 2) {
                const ox = x * f + o * OFFSET_X;

                const xi = Math.floor(ox);

                const at = o * STRIDE;

                if (state[at + CELL] !== xi) enter(at, xi, rows[o]);

                const u = smoothUnit(ox - xi);

                const v = state[at + EASE_Y];

                sum += amps[o] * (state[at + CORNER] + state[at + ALONG] * u + state[at + DOWN] * v + state[at + BOTH] * u * v);
            }

            return sum / norm;
        },
    };
}
