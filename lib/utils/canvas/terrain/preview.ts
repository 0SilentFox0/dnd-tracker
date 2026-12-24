import { createTerrainAssetCache, loadTerrainAssets, type TerrainAssetCache } from './assets';
import { createTerrainRenderer, type TerrainRenderer } from './renderer';

import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import { sharedTerrainWorker } from '@/lib/workers/terrain-client';
import type { TerrainScene } from '@/types/terrain';

const shared = createTerrainAssetCache();

interface Easel {
    canvas: HTMLCanvasElement;
    renderer: TerrainRenderer;
    /** Texture uploads belong to one GL context, the images are shared. */
    assets: TerrainAssetCache;
}

/** Kept between previews: compiling the programs and uploading the textures costs more than the picture. */
let easel: Easel | null = null;

/** Frees the GPU memory of the previews. */
export function releaseTerrainPreview(): void {
    easel?.renderer.dispose();
    easel?.canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
    easel = null;
}

function easelOf({ w, h }: { w: number; h: number }): Easel | null {
    if (easel?.renderer.lost) releaseTerrainPreview();

    if (!easel) {
        const canvas = document.createElement('canvas');

        const renderer = createTerrainRenderer(canvas, sharedTerrainWorker());

        if (!renderer) return null;

        easel = { canvas, renderer, assets: { ...shared, textures: new Set() } };
    }

    if (easel.canvas.width !== w) easel.canvas.width = w;

    if (easel.canvas.height !== h) easel.canvas.height = h;

    return easel;
}

/**
 * Renders `scene` with the real renderer on an offscreen canvas; falls back to `fallback` without WebGL2 or on failure.
 * One picture at a time: a newer call comes only after the older one is `cancelled`.
 */
export async function renderTerrainPreview(
    scene: TerrainScene,
    masks: MaskSet,
    fallback: (s: TerrainScene, m: MaskSet) => ImageData,
    cancelled: () => boolean = () => false,
    labels?: { north: string }
): Promise<ImageData> {
    const current = easelOf(scene.size);

    if (!current) return fallback(scene, masks);

    const { renderer, assets } = current;

    try {
        if (labels) renderer.setSettlementLabels(labels);

        const ok = await loadTerrainAssets(renderer, scene, assets, cancelled);

        if (!ok) return new ImageData(1, 1);

        renderer.uploadMasks(masks);
        await renderer.settleAsync(() => undefined);

        if (cancelled()) return new ImageData(1, 1);

        return renderer.readPixels(scene.size.w, scene.size.h);
    } catch (error) {
        if (cancelled()) return new ImageData(1, 1);

        console.error('[terrain] preview render failed', error);
        releaseTerrainPreview();

        return fallback(scene, masks);
    }
}
