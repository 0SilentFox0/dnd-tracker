import { describe, expect, it, vi } from 'vitest';

import { createMaskTextures, uploadMaskTextures } from '../mask-upload';

import { createMaskSet } from '@/lib/utils/terrain/mask/layers';

const fakeGl = () => {
    const gl = {
        TEXTURE_2D: 1,
        RGBA: 2,
        UNSIGNED_BYTE: 3,
        UNPACK_ROW_LENGTH: 4,
        UNPACK_SKIP_PIXELS: 5,
        UNPACK_SKIP_ROWS: 6,
        createTexture: vi.fn(() => ({})),
        bindTexture: vi.fn(),
        texParameteri: vi.fn(),
        texImage2D: vi.fn(),
        texSubImage2D: vi.fn(),
        pixelStorei: vi.fn(),
    };

    return gl as typeof gl & WebGL2RenderingContext;
};

describe('uploadMaskTextures', () => {
    const set = createMaskSet(8, 8, 3);

    it('uploads every mask in full the first time, then only the dirty rect', () => {
        const gl = fakeGl();

        const textures: WebGLTexture[] = [];

        const size = uploadMaskTextures(gl, textures, { w: 0, h: 0 }, set);

        expect(gl.texImage2D).toHaveBeenCalledTimes(3);
        expect(size).toEqual({ w: 8, h: 8 });

        uploadMaskTextures(gl, textures, size, set, { x0: 1, y0: 1, x1: 4, y1: 3 });

        expect(gl.texImage2D).toHaveBeenCalledTimes(3);
        expect(gl.texSubImage2D).toHaveBeenCalledTimes(3);
    });

    it('sub-uploads only the listed masks, but still fills a missing texture in full', () => {
        const gl = fakeGl();

        const textures: WebGLTexture[] = [{}, {}];

        uploadMaskTextures(gl, textures, { w: 8, h: 8 }, set, { x0: 1, y0: 1, x1: 4, y1: 3 }, [1]);

        expect(gl.texSubImage2D).toHaveBeenCalledTimes(1);
        expect(gl.texImage2D).toHaveBeenCalledTimes(1);
    });

    it('re-uploads in full on resize', () => {
        const gl = fakeGl();

        const textures: WebGLTexture[] = [{}, {}, {}];

        uploadMaskTextures(gl, textures, { w: 4, h: 4 }, set, { x0: 0, y0: 0, x1: 2, y1: 2 });

        expect(gl.texImage2D).toHaveBeenCalledTimes(3);
        expect(gl.texSubImage2D).not.toHaveBeenCalled();
    });
});

describe('createMaskTextures', () => {
    const set = createMaskSet(16, 16, 3);

    const setup = () => {
        const gl = fakeGl();

        const textures = createMaskTextures(gl);

        textures.queue(set);
        textures.flush();
        vi.mocked(gl.texImage2D).mockClear();

        return { gl, textures };
    };

    it('uploads once for all changes of a frame: the union of the rects, only the touched masks', () => {
        const { gl, textures } = setup();

        textures.queue(set, { x0: 1, y0: 1, x1: 3, y1: 3 }, [0]);
        textures.queue(set, { x0: 6, y0: 2, x1: 8, y1: 9 }, [0, 2]);

        expect(gl.texSubImage2D).not.toHaveBeenCalled();

        textures.flush();
        textures.flush();

        expect(vi.mocked(gl.texSubImage2D).mock.calls.map((call) => call.slice(2, 6))).toEqual([[1, 1, 7, 8], [1, 1, 7, 8]]);
        expect(gl.texImage2D).not.toHaveBeenCalled();
    });

    it.each([
        ['an unknown change before a stroke', (t: ReturnType<typeof createMaskTextures>) => (t.queue(set), t.queue(set, { x0: 1, y0: 1, x1: 3, y1: 3 }, [0]))],
        ['an unknown change after a stroke', (t: ReturnType<typeof createMaskTextures>) => (t.queue(set, { x0: 1, y0: 1, x1: 3, y1: 3 }, [0]), t.queue(set))],
        ['another set', (t: ReturnType<typeof createMaskTextures>) => t.queue(createMaskSet(16, 16, 3), { x0: 1, y0: 1, x1: 3, y1: 3 }, [0])],
    ])('uploads everything after %s', (_name, change) => {
        const { gl, textures } = setup();

        change(textures);
        textures.flush();

        expect(gl.texImage2D).toHaveBeenCalledTimes(3);
        expect(gl.texSubImage2D).not.toHaveBeenCalled();
    });
});
