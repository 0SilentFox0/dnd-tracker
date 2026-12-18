import { createTerrainAssetCache, loadTerrainAssets } from './assets';
import { createTerrainRenderer } from './renderer';

import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainScene } from '@/types/terrain';

const cache = createTerrainAssetCache();

/** Renders `scene` with the real renderer on an offscreen canvas; falls back to `fallback` without WebGL2. */
export async function renderTerrainPreview(
    scene: TerrainScene,
    masks: MaskSet,
    fallback: (s: TerrainScene, m: MaskSet) => ImageData
): Promise<ImageData> {
    const canvas = document.createElement('canvas');

    canvas.width = scene.size.w;
    canvas.height = scene.size.h;

    const renderer = createTerrainRenderer(canvas);

    if (!renderer) return fallback(scene, masks);

    try {
        await loadTerrainAssets(renderer, scene, cache, () => false);
        renderer.uploadMasks(masks);

        return renderer.readPixels(scene.size.w, scene.size.h);
    } finally {
        renderer.dispose();
    }
}
