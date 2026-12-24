import { describe, expect, it } from 'vitest';

import { mulberry32 } from '@/lib/utils/common/rng';
import { gaussBlur } from '@/lib/utils/terrain/world/blur';
import { spansOf } from '@/lib/utils/terrain/world/box-blur';

/** The blur as it was first written: one running sum per line, the whole picture. */
function reference(src: Float32Array, w: number, h: number, radii: readonly number[]): Float32Array {
    const pass = (from: Float32Array, len: number, lines: number, stride: number, lineStride: number, radius: number) => {
        const to = new Float32Array(from.length);

        const inv = 1 / (2 * radius + 1);

        for (let l = 0; l < lines; l++) {
            const base = l * lineStride;

            const at = (i: number) => from[base + Math.min(Math.max(i, 0), len - 1) * stride];

            let acc = at(0) * radius;

            for (let k = 0; k < radius; k++) acc += at(k);

            for (let i = 0; i < len; i++) {
                acc += at(i + radius);
                to[base + i * stride] = acc * inv;
                acc -= at(i - radius);
            }
        }

        return to;
    };

    return radii.reduce((a, r) => pass(pass(a, w, h, 1, w, r), h, w, w, 1, r), src);
}

// sigma -> box radii of `gaussBlur`
const SIGMAS: [number, number[]][] = [
    [2, [1, 1, 2]],
    [6.67, [6, 6, 7]],
    [16, [15, 15, 16]],
];

type Shape = (x: number, y: number, rnd: () => number) => number;

const SHAPES: Record<string, Shape> = {
    noise: (_x, _y, rnd) => Math.round(rnd() * 255) / 255,
    'spot in the middle': (x, y, rnd) => (x > 30 && x < 41 && y > 20 && y < 27 ? rnd() : 0),
    'left top corner': (x, y, rnd) => (x < 4 && y < 3 ? rnd() : 0),
    'right bottom corner': (x, y, rnd) => (x > 66 && y > 47 ? rnd() : 0),
    'two far points': (x, y) => ((x === 3 && y === 44) || (x === 60 && y === 5) ? 1 / 3 : 0),
    'a slope over many magnitudes': (x, y, rnd) => (Math.abs(x - y) < 6 ? rnd() * 10 ** -((x + y) % 23) : 0),
    'rows of dust': (x, y, rnd) => (y % 11 === 0 && rnd() < 0.1 ? 10 ** -Math.floor(rnd() * 30) : 0),
    empty: () => 0,
};

describe('box blur', () => {
    const cases = Object.keys(SHAPES).flatMap((shape) => SIGMAS.map(([sigma, radii]) => ({ shape, sigma, radii })));

    it.each(cases)('$shape, sigma $sigma: every bit as in the plain running sum', ({ shape, sigma, radii }) => {
        for (const [w, h] of [[71, 53], [70, 9], [5, 60]]) {
            const rnd = mulberry32(7);

            const src = Float32Array.from({ length: w * h }, (_, i) => SHAPES[shape](i % w, Math.floor(i / w), rnd));

            const bits = (f: Float32Array) => Buffer.from(f.buffer, f.byteOffset, f.byteLength);

            expect(bits(gaussBlur(src, w, h, sigma)).equals(bits(reference(src, w, h, radii)))).toBe(true);
        }
    });

    it('spansOf holds every point that is not 0 and no more', () => {
        const src = new Float32Array(20 * 4);

        expect(spansOf(src, 20, 4)).toBeNull();

        src[1 * 20 + 4] = 0.5;
        src[1 * 20 + 9] = 0.5;
        src[3 * 20 + 2] = 0.5;

        expect(spansOf(src, 20, 4)).toEqual({ from: Int32Array.of(0, 4, 0, 2), to: Int32Array.of(0, 10, 0, 3) });
    });
});
