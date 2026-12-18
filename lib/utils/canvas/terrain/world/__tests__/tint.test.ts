import { describe, expect, it } from 'vitest';

import { applyDesertTint, desertTintMatrix } from '../tint';

function sepia(c: number[], a: number): number[] {
    const [r, g, b] = c;

    const k = 1 - a;

    return [
        (0.393 + 0.607 * k) * r + (0.769 - 0.769 * k) * g + (0.189 - 0.189 * k) * b,
        (0.349 - 0.349 * k) * r + (0.686 + 0.314 * k) * g + (0.168 - 0.168 * k) * b,
        (0.272 - 0.272 * k) * r + (0.534 - 0.534 * k) * g + (0.131 + 0.869 * k) * b,
    ];
}

function saturate(c: number[], s: number): number[] {
    const [r, g, b] = c;

    return [
        (0.213 + 0.787 * s) * r + (0.715 - 0.715 * s) * g + (0.072 - 0.072 * s) * b,
        (0.213 - 0.213 * s) * r + (0.715 + 0.285 * s) * g + (0.072 - 0.072 * s) * b,
        (0.213 - 0.213 * s) * r + (0.715 - 0.715 * s) * g + (0.072 + 0.928 * s) * b,
    ];
}

function hue(c: number[], deg: number): number[] {
    const [r, g, b] = c;

    const cs = Math.cos((deg * Math.PI) / 180);

    const sn = Math.sin((deg * Math.PI) / 180);

    return [
        (0.213 + cs * 0.787 - sn * 0.213) * r + (0.715 - cs * 0.715 - sn * 0.715) * g + (0.072 - cs * 0.072 + sn * 0.928) * b,
        (0.213 - cs * 0.213 + sn * 0.143) * r + (0.715 + cs * 0.285 + sn * 0.14) * g + (0.072 - cs * 0.072 - sn * 0.283) * b,
        (0.213 - cs * 0.213 - sn * 0.787) * r + (0.715 - cs * 0.715 + sn * 0.715) * g + (0.072 + cs * 0.928 + sn * 0.072) * b,
    ];
}

const chain = (c: number[]) => hue(saturate(sepia(c, 0.6), 1.4), -8);

describe('desert tint', () => {
    it('matrix equals the sepia, saturate, hue-rotate chain on basis vectors', () => {
        const m = desertTintMatrix();

        expect(m).toHaveLength(9);

        [[1, 0, 0], [0, 1, 0], [0, 0, 1]].forEach((v, col) => {
            const expected = chain(v);

            [0, 1, 2].forEach((row) => expect(m[row * 3 + col]).toBeCloseTo(expected[row], 6));
        });
    });

    it('tints white within tolerance and keeps alpha', () => {
        const data = new Uint8ClampedArray([255, 255, 255, 77, 120, 90, 40, 255]);

        applyDesertTint(data);

        const expected = chain([255, 255, 255]);

        [0, 1, 2].forEach((i) => expect(Math.abs(data[i] - Math.min(255, expected[i]))).toBeLessThanOrEqual(12));
        expect(data[3]).toBe(77);
        expect(data[7]).toBe(255);
    });
});
