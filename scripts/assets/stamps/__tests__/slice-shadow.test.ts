import { randomBytes } from 'node:crypto';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

import type { Rgba } from '../slice';
import { keyMagenta, neutralizeShadow, normalize, STAMP_MAX_BYTES } from '../slice';

const W = 40;

function strip(fill: (x: number) => [number, number, number, number]): Rgba {
    const data = new Uint8Array(W * 4);

    for (let x = 0; x < W; x++) data.set(fill(x), x * 4);

    return { width: W, height: 1, data };
}

const px = (img: Rgba, x: number) => [...img.data.slice(x * 4, x * 4 + 4)];

describe('neutralizeShadow', () => {
    const img = strip((x) => (x < 10 ? [0, 0, 0, 0] : [200, 50, 180, 255]));

    it('greys magenta-tinted pixels near transparency only', () => {
        const out = neutralizeShadow(img, 5);

        expect(px(out, 10)).toEqual([50, 50, 50, 255]);
        expect(px(out, 14)).toEqual([50, 50, 50, 255]);
        expect(px(out, 15)).toEqual([200, 50, 180, 255]);
        expect(px(out, 5)).toEqual([0, 0, 0, 0]);
    });

    it('keeps genuinely coloured pixels and does not mutate the input', () => {
        const green = strip((x) => (x < 10 ? [0, 0, 0, 0] : [40, 160, 40, 255]));

        expect(px(neutralizeShadow(green, 5), 10)).toEqual([40, 160, 40, 255]);

        neutralizeShadow(img, 5);
        expect(px(img, 10)).toEqual([200, 50, 180, 255]);
    });
});

describe('keyMagenta bg option', () => {
    it('keys out a custom background colour', () => {
        const w = 40;

        const h = 9;

        const data = new Uint8Array(w * h * 4);

        for (let p = 0; p < w * h; p++)
            data.set(p % w < 20 ? [250, 10, 140, 255] : [20, 200, 20, 255], p * 4);

        const out = keyMagenta({ width: w, height: h, data }, { bg: [250, 10, 140] });

        const at = (x: number, y: number) => out.data[(y * w + x) * 4 + 3];

        expect(at(5, 4)).toBe(0);
        expect(at(30, 4)).toBe(255);
    });
});

describe('normalize quality ladder', () => {
    it('falls back to a lower quality for incompressible art and stays valid webp', async () => {
        const size = 3 * 256;

        const data = new Uint8Array(randomBytes(size * size * 4));

        for (let i = 3; i < data.length; i += 4) data[i] = 255;

        const out = await normalize({ width: size, height: size, data }, 3, 3);

        const high = await sharp(Buffer.from(data), {
            raw: { width: size, height: size, channels: 4 },
        })
            .webp({ quality: 85 })
            .toBuffer();

        expect(high.length).toBeGreaterThan(STAMP_MAX_BYTES);
        expect(out.length).toBeLessThan(high.length);
        expect((await sharp(out).metadata()).format).toBe('webp');
    });
});
