import { describe, expect, it } from 'vitest';

import { edgeSeam, focusRatio, lumaStats } from '../metrics';

const make = (
    w: number,
    h: number,
    f: (x: number, y: number) => number
): Uint8Array => {
    const px = new Uint8Array(w * h * 3);

    for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) px.fill(f(x, y), (y * w + x) * 3, (y * w + x) * 3 + 3);

    return px;
};

describe('edgeSeam', () => {
    it('is near zero for a periodic pattern', () => {
        const px = make(256, 256, (x, y) =>
            Math.round(
                128 +
                    60 *
                        Math.sin((2 * Math.PI * x) / 256) *
                        Math.cos((2 * Math.PI * y) / 256)
            )
        );

        expect(edgeSeam(px, 256, 256)).toBeLessThan(0.01);
    });

    it('is high when opposite edges differ sharply', () => {
        const px = make(256, 256, (x, y) => (x < 128 || y < 128 ? 0 : 255));

        expect(edgeSeam(px, 256, 256)).toBeGreaterThan(0.2);
    });
});

describe('lumaStats', () => {
    it('reports zero sigma for a flat tile', () => {
        const { mean, sigma } = lumaStats(make(64, 64, () => 128), 64, 64);

        expect(mean).toBeCloseTo(128 / 255, 2);
        expect(sigma).toBeCloseTo(0, 5);
    });
});

describe('focusRatio', () => {
    it('is about 1 for uniform texture', () => {
        const px = make(256, 256, (x, y) => ((x * 7 + y * 13) % 32) + 100);

        expect(focusRatio(px, 256, 256)).toBeLessThan(1.5);
    });

    it('exceeds 3 with a bright blotch in one block', () => {
        const px = make(256, 256, (x, y) =>
            x >= 64 && x < 128 && y >= 64 && y < 128
                ? (x + y) % 2 === 0
                    ? 255
                    : 0
                : 120 + ((x + y) % 3)
        );

        expect(focusRatio(px, 256, 256)).toBeGreaterThan(3);
    });
});
