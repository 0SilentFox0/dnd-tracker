import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

import { encodeMaskPng, maskKey } from '@/lib/utils/canvas/terrain/png';

describe('maskKey', () => {
    it('is stable for equal bytes and differs for different bytes', async () => {
        const a = new Uint8ClampedArray([1, 2, 3, 4]);

        const b = new Uint8ClampedArray([1, 2, 3, 4]);

        const c = new Uint8ClampedArray([1, 2, 3, 5]);

        expect(await maskKey(a)).toBe(await maskKey(b));
        expect(await maskKey(a)).not.toBe(await maskKey(c));
        expect(await maskKey(a)).toMatch(/^[0-9a-f]{64}$/);
    });
});

describe('encodeMaskPng', () => {
    it('round-trips raw RGBA including the alpha channel', async () => {
        const w = 3;

        const h = 2;

        const data = new Uint8ClampedArray(w * h * 4).map((_, i) => (i * 37) % 256);

        const bytes = new Uint8Array(await (await encodeMaskPng(data, w, h)).arrayBuffer());

        expect(Array.from(bytes.slice(0, 8))).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);

        const view = new DataView(bytes.buffer);

        expect(view.getUint32(16)).toBe(w);
        expect(view.getUint32(20)).toBe(h);

        const idatLen = view.getUint32(33);

        const raw = inflateSync(bytes.slice(41, 41 + idatLen));

        for (let y = 0; y < h; y++) {
            expect(raw[y * (w * 4 + 1)]).toBe(0);
            expect(Array.from(raw.slice(y * (w * 4 + 1) + 1, (y + 1) * (w * 4 + 1)))).toEqual(
                Array.from(data.slice(y * w * 4, (y + 1) * w * 4)),
            );
        }
    });
});
