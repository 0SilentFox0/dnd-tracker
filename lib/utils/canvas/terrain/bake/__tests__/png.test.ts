import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

import { decodeMaskPng, encodeMaskPng, maskKey } from '@/lib/utils/canvas/terrain/bake/png';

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

describe('decodeMaskPng', () => {
    it('round-trips byte-identical, keeping rgb under alpha 0', async () => {
        const w = 5;

        const h = 4;

        const data = new Uint8ClampedArray(w * h * 4).map((_, i) => (i * 53 + 7) % 256);

        data.set([200, 100, 50, 0], 0);
        data.set([1, 2, 3, 0], 8);

        const out = await decodeMaskPng(await encodeMaskPng(data, w, h));

        expect(out.w).toBe(w);
        expect(out.h).toBe(h);
        expect(Array.from(out.data)).toEqual(Array.from(data));
    });

    it('rejects non-PNG and unsupported formats', async () => {
        await expect(decodeMaskPng(new Blob([new Uint8Array([1, 2, 3])]))).rejects.toThrow();

        const png = new Uint8Array(await (await encodeMaskPng(new Uint8ClampedArray(4), 1, 1)).arrayBuffer());

        png[24] = 16;

        await expect(decodeMaskPng(new Blob([png]))).rejects.toThrow('Unsupported');
    });

    it('decodes all filter types', async () => {
        const { deflateSync } = await import('node:zlib');

        const w = 2;

        const h = 5;

        const px = new Uint8Array(w * h * 4).map((_, i) => (i * 29 + 3) % 256);

        const row = w * 4;

        const filtered = new Uint8Array((row + 1) * h);

        const at = (y: number, i: number) => (y < 0 || i < 0 ? 0 : px[y * row + i]);

        const pa = (a: number, b: number, c: number) => {
            const p = a + b - c;

            const da = Math.abs(p - a);

            const db = Math.abs(p - b);

            const dc = Math.abs(p - c);

            return da <= db && da <= dc ? a : db <= dc ? b : c;
        };

        for (let y = 0; y < h; y++) {
            filtered[y * (row + 1)] = y;

            for (let i = 0; i < row; i++) {
                const l = at(y, i - 4);

                const u = at(y - 1, i);

                const ul = at(y - 1, i - 4);

                const pred = [0, l, u, (l + u) >> 1, pa(l, u, ul)][y];

                filtered[y * (row + 1) + 1 + i] = (px[y * row + i] - pred) & 255;
            }
        }

        const base = new Uint8Array(await (await encodeMaskPng(new Uint8ClampedArray(w * h * 4), w, h)).arrayBuffer());

        const idatLen = new DataView(base.buffer).getUint32(33);

        const body = new Uint8Array(deflateSync(filtered));

        const head = base.slice(0, 33);

        const tail = base.slice(41 + idatLen + 4);

        const chunkBytes = new Uint8Array(12 + body.length);

        new DataView(chunkBytes.buffer).setUint32(0, body.length);
        chunkBytes.set([73, 68, 65, 84], 4);
        chunkBytes.set(body, 8);

        const out = await decodeMaskPng(new Blob([head, chunkBytes, tail]));

        expect(Array.from(out.data)).toEqual(Array.from(px));
    });
});
