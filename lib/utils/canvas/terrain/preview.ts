import { createTerrainAssetCache, loadTerrainAssets } from './assets';
import { createTerrainRenderer } from './renderer';

import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import { sharedTerrainWorker } from '@/lib/workers/terrain-client';
import type { TerrainScene } from '@/types/terrain';

const shared = createTerrainAssetCache();

/** Renders `scene` with the real renderer on an offscreen canvas; falls back to `fallback` without WebGL2 or on failure. */
export async function renderTerrainPreview(
    scene: TerrainScene,
    masks: MaskSet,
    fallback: (s: TerrainScene, m: MaskSet) => ImageData,
    cancelled: () => boolean = () => false,
    labels?: { north: string }
): Promise<ImageData> {
    const canvas = document.createElement('canvas');

    canvas.width = scene.size.w;
    canvas.height = scene.size.h;

    const renderer = createTerrainRenderer(canvas, sharedTerrainWorker());

    if (!renderer) return fallback(scene, masks);

    try {
        if (labels) renderer.setSettlementLabels(labels);

        // texture uploads belong to one GL context, so only the image caches are shared
        const ok = await loadTerrainAssets(renderer, scene, { ...shared, textures: new Set() }, cancelled);

        if (!ok) return new ImageData(1, 1);

        renderer.uploadMasks(masks);
        await renderer.settleAsync(() => undefined);

        if (cancelled()) return new ImageData(1, 1);

        return renderer.readPixels(scene.size.w, scene.size.h);
    } catch (error) {
        console.error('[terrain] preview render failed', error);

        return fallback(scene, masks);
    } finally {
        renderer.dispose();
        canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
    }
}
