import { createTexture, uploadImage } from '@/lib/utils/canvas/terrain/gl';
import { createShadowCache } from '@/lib/utils/canvas/terrain/settlement/filter';
import { type MakeCanvas, MAX_EDGE } from '@/lib/utils/canvas/terrain/settlement/frame';
import type { LayerPainter } from '@/lib/utils/canvas/terrain/settlement/layer-painter';
import type { Settlement } from '@/types/terrain';

export interface ContentLayer {
    readonly texture: WebGLTexture;
    /** Canvas px per su. */
    readonly res: number;
    /** Grows whenever the ground is repainted. */
    readonly baseVersion: number;
    invalidate(what: 'top' | 'all' | 'textures'): void;
    /** Canvases and patterns only: enough to paint other targets. */
    prepare(s: Settlement): void;
    update(s: Settlement): void;
    dispose(): void;
}

/** The whole settlement in one texture, repainted only after a change. */
export function createContentLayer(gl: WebGL2RenderingContext, createCanvas: MakeCanvas, painter: LayerPainter): ContentLayer {
    const texture = createTexture(gl);

    const shadows = createShadowCache(createCanvas);

    let layers: { base: HTMLCanvasElement; top: HTMLCanvasElement } | null = null;

    let res = 2;

    let baseVersion = 0;

    let texturesDirty = true;

    let baseDirty = true;

    // also true before the first upload
    let topDirty = true;

    function invalidate(what: 'top' | 'all' | 'textures'): void {
        topDirty = true;

        if (what !== 'top') baseDirty = true;

        if (what === 'textures') texturesDirty = true;
    }

    function prepare(s: Settlement): { base: HTMLCanvasElement; top: HTMLCanvasElement } {
        res = Math.min(2, MAX_EDGE / Math.max(s.w, s.h));

        const w = Math.ceil(s.w * res);

        const h = Math.ceil(s.h * res);

        if (!layers || layers.base.width !== w || layers.base.height !== h) {
            layers = { base: createCanvas(w, h), top: createCanvas(w, h) };
            invalidate('textures');
        }

        if (texturesDirty) {
            painter.buildTextures(layers.base.getContext('2d')!);
            texturesDirty = false;
            invalidate('all');
        }

        return layers;
    }

    return {
        texture,
        get res() {
            return res;
        },
        get baseVersion() {
            return baseVersion;
        },
        invalidate,
        prepare,
        update(s) {
            const { base, top } = prepare(s);

            if (!topDirty) return;

            if (baseDirty) baseVersion++;

            painter.paint(s, { base, top, scale: res, origin: [0, 0], shadows: shadows.get }, baseDirty);
            baseDirty = false;
            topDirty = false;
            uploadImage(gl, texture, top, { premultiply: true });
        },
        dispose() {
            gl.deleteTexture(texture);
            shadows.dispose();
        },
    };
}
