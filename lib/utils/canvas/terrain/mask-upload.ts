import { createTexture } from '@/lib/utils/canvas/terrain/gl';
import type { DirtyRect } from '@/lib/utils/terrain/mask/brush';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';

/** Uploads the mask set into `textures` (a dirty rect is a sub-upload unless the size changed; `only` limits a sub-upload to those mask indices); returns the new mask size. */
export function uploadMaskTextures(
    gl: WebGL2RenderingContext,
    textures: WebGLTexture[],
    prev: { w: number; h: number },
    set: MaskSet,
    dirty?: DirtyRect | null,
    only?: readonly number[] | null,
): { w: number; h: number } {
    const resized = set.w !== prev.w || set.h !== prev.h;

    set.data.forEach((data, i) => {
        let tex = textures[i];

        const fresh = !tex || resized;

        if (!fresh && dirty && only && !only.includes(i)) return;

        if (!tex) {
            tex = createTexture(gl);
            textures[i] = tex;
        }

        gl.bindTexture(gl.TEXTURE_2D, tex);

        const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);

        if (fresh || !dirty) {
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, set.w, set.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytes);

            return;
        }

        const x0 = Math.max(0, dirty.x0);

        const y0 = Math.max(0, dirty.y0);

        const w = Math.min(set.w, dirty.x1) - x0;

        const h = Math.min(set.h, dirty.y1) - y0;

        if (w <= 0 || h <= 0) return;

        gl.pixelStorei(gl.UNPACK_ROW_LENGTH, set.w);
        gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, x0);
        gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y0);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, y0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
        gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
        gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0);
        gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
    });

    return { w: set.w, h: set.h };
}
