import { loadTerrainAssets } from './assets';
import { createEaselStand } from './easel';

import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import { sharedTerrainWorker } from '@/lib/workers/terrain-client';
import type { TerrainScene } from '@/types/terrain';

const stand = createEaselStand(sharedTerrainWorker);

/** Frees the GPU memory of the previews. */
export const releaseTerrainPreview = stand.release;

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
    const current = stand.of(scene.size);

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
