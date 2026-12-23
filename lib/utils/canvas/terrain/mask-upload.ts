import { createTexture } from '@/lib/utils/canvas/terrain/gl';
import { type DirtyRect, unionRects } from '@/lib/utils/terrain/mask/brush';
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

export interface MaskTextures {
    readonly list: WebGLTexture[];
    readonly size: { w: number; h: number };
    /** The set of the last change. */
    readonly current: MaskSet | null;
    /** Remembers a change (see `uploadMaskTextures`) until `flush`, so the pointer events of a frame cost one upload. */
    queue(set: MaskSet, dirty?: DirtyRect | null, only?: readonly number[] | null): void;
    flush(): void;
    dispose(): void;
}

export function createMaskTextures(gl: WebGL2RenderingContext): MaskTextures {
    const list: WebGLTexture[] = [];

    let size = { w: 0, h: 0 };

    let current: MaskSet | null = null;

    /** A null rect is the whole mask, null `only` every mask. */
    let queued: { dirty: DirtyRect | null; only: number[] | null } | null = null;

    return {
        list,
        get size() {
            return size;
        },
        get current() {
            return current;
        },
        queue(set, dirty = null, only = null) {
            const whole = !dirty || set !== current || (queued && !queued.dirty);

            const all = whole || !only || (queued && !queued.only);

            current = set;
            queued = {
                dirty: whole ? null : unionRects(queued?.dirty ?? null, dirty),
                only: all ? null : [...new Set([...(queued?.only ?? []), ...only])],
            };
        },
        flush() {
            if (!queued || !current) return;

            size = uploadMaskTextures(gl, list, size, current, queued.dirty, queued.only);
            queued = null;
        },
        dispose() {
            list.forEach((t) => gl.deleteTexture(t));
            list.length = 0;
            queued = null;
        },
    };
}
