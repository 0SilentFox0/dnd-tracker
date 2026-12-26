import { createCanvas } from '@/lib/utils/canvas/create-canvas';
import { getGl2, loseContext } from '@/lib/utils/canvas/gl';
import { createTerrainAssetCache, type TerrainAssetCache } from '@/lib/utils/canvas/terrain/assets';
import { createTerrainRenderer, type TerrainRenderer } from '@/lib/utils/canvas/terrain/renderer';
import type { TerrainWorker } from '@/lib/workers/terrain-client';

export interface Easel {
    canvas: HTMLCanvasElement;
    renderer: TerrainRenderer;
    /** Texture uploads belong to one GL context, the images are shared. */
    assets: TerrainAssetCache;
}

export interface EaselStand {
    /** The easel with a canvas of this size; null without WebGL2. */
    of(size: { w: number; h: number }): Easel | null;
    /** Frees the GPU memory. */
    release(): void;
}

/** An offscreen canvas kept between pictures: compiling the programs and uploading the textures costs more than a picture. */
export function createEaselStand(worker: () => TerrainWorker): EaselStand {
    const shared = createTerrainAssetCache();

    let easel: Easel | null = null;

    function release(): void {
        easel?.renderer.dispose();

        const gl = easel && getGl2(easel.canvas);

        if (gl) loseContext(gl);

        easel = null;
    }

    return {
        of({ w, h }) {
            if (easel?.renderer.lost) release();

            if (!easel) {
                const canvas = createCanvas(w, h);

                const renderer = createTerrainRenderer(canvas, worker());

                if (!renderer) return null;

                easel = { canvas, renderer, assets: { ...shared, textures: new Set() } };
            }

            if (easel.canvas.width !== w) easel.canvas.width = w;

            if (easel.canvas.height !== h) easel.canvas.height = h;

            return easel;
        },
        release,
    };
}
