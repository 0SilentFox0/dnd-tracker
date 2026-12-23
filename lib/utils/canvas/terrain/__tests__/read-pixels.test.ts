import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readFramePixels } from '../read-pixels';

interface Texture {
    data: Uint8ClampedArray;
    w: number;
}

/** Framebuffers over arrays: just what a frame needs to be drawn, turned over by a blit and read. */
function fakeGl() {
    const bound = { tex: null as Texture | null, read: null as { tex?: Texture } | null, draw: null as { tex?: Texture } | null };

    const live = new Set<unknown>();

    const make = () => {
        const it = { data: new Uint8ClampedArray(0), w: 0 };

        live.add(it);

        return it;
    };

    const gl = {
        FRAMEBUFFER: 1,
        READ_FRAMEBUFFER: 2,
        MAX_TEXTURE_SIZE: 3,
        getParameter: () => 64,
        createTexture: make,
        createFramebuffer: make,
        deleteTexture: (it: unknown) => live.delete(it),
        deleteFramebuffer: (it: unknown) => live.delete(it),
        bindTexture: (_: number, tex: Texture) => (bound.tex = tex),
        texParameteri: () => undefined,
        texImage2D: (...a: number[]) => Object.assign(bound.tex as Texture, { data: new Uint8ClampedArray(a[3] * a[4] * 4), w: a[3] }),
        bindFramebuffer: (target: number, fbo: { tex?: Texture } | null) => {
            bound.read = fbo;

            if (target === 1) bound.draw = fbo;
        },
        framebufferTexture2D: (...a: unknown[]) => ((bound.draw as { tex?: Texture }).tex = a[3] as Texture),
        blitFramebuffer: (...a: number[]) => {
            const [from, to] = [bound.read?.tex as Texture, bound.draw?.tex as Texture];

            const h = a[3];

            const turned = a[5] > a[7];

            for (let y = 0; y < h; y++) to.data.set(from.data.subarray(y * from.w * 4, (y + 1) * from.w * 4), (turned ? h - 1 - y : y) * to.w * 4);
        },
        readPixels: vi.fn((...a: unknown[]) => (a[6] as Uint8ClampedArray).set((bound.read?.tex as Texture).data)),
    };

    return { gl: gl as unknown as WebGL2RenderingContext, readPixels: gl.readPixels, drawn: () => bound.draw?.tex as Texture, live };
}

/** The row flip that ran on the main thread before. */
function flipRows(raw: Uint8ClampedArray, w: number, h: number) {
    const out = new Uint8ClampedArray(raw.length);

    for (let y = 0; y < h; y++) out.set(raw.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);

    return out;
}

describe('readFramePixels', () => {
    beforeEach(() => {
        vi.stubGlobal(
            'ImageData',
            class {
                constructor(
                    readonly data: Uint8ClampedArray,
                    readonly width: number,
                    readonly height: number
                ) {}
            }
        );
    });

    it.each([
        [6, 4],
        [5, 7],
        [3, 1],
    ])('gives a %ix%i frame top row first, byte for byte, alpha included', (w, h) => {
        const { gl, drawn, readPixels, live } = fakeGl();

        const raw = Uint8ClampedArray.from({ length: w * h * 4 }, (_, i) => (i * 37 + 11) % 256);

        const image = readFramePixels(gl, w, h, () => drawn().data.set(raw));

        expect(image.data).toEqual(flipRows(raw, w, h));
        expect([image.width, image.height]).toEqual([w, h]);
        expect(readPixels).toHaveBeenCalledTimes(1);
        expect(live.size).toBe(0);
    });

    it('refuses a size the GPU cannot hold', () => {
        expect(() => readFramePixels(fakeGl().gl, 65, 1, () => undefined)).toThrow('MAX_TEXTURE_SIZE');
    });
});
