import { describe, expect, it } from 'vitest';

import { mulberry32 } from '@/lib/utils/common/rng';
import { columnNoise, columnsOf } from '@/lib/utils/terrain/generate/world/noise';

/** The noise as it was first written: every point by itself. */
function reference(seed: number, octaves: number, persistence: number, x: number, y: number): number {
    const hash = (xi: number, yi: number) => {
        let h = Math.imul(xi, 374761393) ^ Math.imul(yi, 668265263) ^ Math.imul(seed, 1274126177);

        h = Math.imul(h ^ (h >>> 13), 1274126177);

        return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    };

    let [sum, norm, amp, f] = [0, 0, 1, 1];

    for (let o = 0; o < octaves; o++) {
        const [ox, oy] = [x * f + o * 17.3, y * f + o * -9.1];

        const [xi, yi] = [Math.floor(ox), Math.floor(oy)];

        const [u, v] = [ox - xi, oy - yi].map((t) => t * t * (3 - 2 * t));

        const [a, b, c, d] = [hash(xi, yi), hash(xi + 1, yi), hash(xi, yi + 1), hash(xi + 1, yi + 1)];

        sum += amp * (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v);
        norm += amp;
        amp *= persistence;
        f *= 2;
    }

    return sum / norm;
}

describe('columnNoise', () => {
    // slow and fast against the lattice, a rising and a falling row of columns
    it.each([[3, 0], [40, 50], [880, 0], [-60, 7]])('columns %d cells apart in all, from %d: the plain noise at any column in any order', (span, from) => {
        const w = 77;

        const columns = columnsOf(w, (x) => ((x + 0.5) / w) * span + from);

        const noise = columnNoise(909, { octaves: 3, persistence: 0.55 }, columns);

        const rnd = mulberry32(5);

        for (const y of [0, 0.31, 0.32, 17.9, 18, -4.2]) {
            noise.row(y);

            for (let i = 0; i < 150; i++) {
                const x = Math.floor(rnd() * w);

                expect(noise.at(x)).toBe(reference(909, 3, 0.55, columns[x], y));
            }
        }
    });
});
