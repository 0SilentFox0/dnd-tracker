import { smoothUnit } from '@/lib/utils/common/geometry/easing';

function hash2(x: number, y: number, seed: number): number {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177);

    h = Math.imul(h ^ (h >>> 13), 1274126177);

    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const OFFSET_X = 17.3;

const OFFSET_Y = -9.1;

/** Columns worked out at once: where the caller skips the sea, whole blocks cost nothing. */
const BLOCK = 32;

export interface ColumnNoise {
    row(y: number): void;
    /** The noise at a column of the row; columns are asked for in any order. */
    at(column: number): number;
}

/** The columns of a picture of width `w`, each at the place the noise has there. */
export const columnsOf = (w: number, at: (x: number) => number): Float64Array => Float64Array.from({ length: w }, (_, x) => at(x));

/**
 * Value noise in octaves, 0..1, at fixed columns of one row after another. What depends on the column alone is worked out once,
 * and the corners of a lattice cell are hashed when a row enters it.
 * Changing a single operation here changes every map made from a seed.
 */
export function columnNoise(seed: number, { octaves, persistence }: { octaves: number; persistence: number }, columns: Float64Array): ColumnNoise {
    const w = columns.length;

    const amps = new Float64Array(octaves);

    let norm = 0;

    for (let o = 0, amp = 1; o < octaves; o++, amp *= persistence) {
        amps[o] = amp;
        norm += amp;
    }

    /** Octave by octave: the lattice cell of a column and the eased place in it. */
    const cells = new Int32Array(octaves * w);

    const ease = new Float64Array(octaves * w);

    for (let o = 0, f = 1; o < octaves; o++, f *= 2) {
        for (let x = 0; x < w; x++) {
            const ox = columns[x] * f + o * OFFSET_X;

            const cell = Math.floor(ox);

            cells[o * w + x] = cell;
            ease[o * w + x] = smoothUnit(ox - cell);
        }
    }

    const rowCells = new Int32Array(octaves);

    const rowEase = new Float64Array(octaves);

    const out = new Float64Array(w);

    /** The row a block was worked out for. */
    const doneFor = new Int32Array(Math.ceil(w / BLOCK));

    let current = 0;

    function addOctave(o: number, from: number, to: number): void {
        const amp = amps[o];

        const v = rowEase[o];

        const yi = rowCells[o];

        const base = o * w;

        let cell = NaN;

        let a = 0;

        let b = 0;

        let c = 0;

        let d = 0;

        for (let x = from; x < to; x++) {
            const xi = cells[base + x];

            if (xi !== cell) {
                const next = xi === cell + 1;

                a = next ? b : hash2(xi, yi, seed);
                c = next ? d : hash2(xi, yi + 1, seed);
                b = hash2(xi + 1, yi, seed);
                d = hash2(xi + 1, yi + 1, seed);
                cell = xi;
            }

            const u = ease[base + x];

            out[x] += amp * (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v);
        }
    }

    function fill(block: number): void {
        const from = block * BLOCK;

        const to = Math.min(w, from + BLOCK);

        out.fill(0, from, to);

        for (let o = 0; o < octaves; o++) addOctave(o, from, to);

        for (let x = from; x < to; x++) out[x] /= norm;

        doneFor[block] = current;
    }

    return {
        row(y) {
            current++;

            for (let o = 0, f = 1; o < octaves; o++, f *= 2) {
                const oy = y * f + o * OFFSET_Y;

                rowCells[o] = Math.floor(oy);
                rowEase[o] = smoothUnit(oy - rowCells[o]);
            }
        },
        at(column) {
            const block = (column / BLOCK) | 0;

            if (doneFor[block] !== current) fill(block);

            return out[column];
        },
    };
}
