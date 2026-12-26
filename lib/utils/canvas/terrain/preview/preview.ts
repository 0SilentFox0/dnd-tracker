import { createPictureDesk } from './picture';

import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import { previewOffPage } from '@/lib/workers/picture-client';
import { sharedTerrainWorker } from '@/lib/workers/terrain-client';
import type { TerrainScene } from '@/types/maps/terrain';

const desk = createPictureDesk(sharedTerrainWorker);

/** Frees the GPU memory of the previews drawn on the page. */
export const releaseTerrainPreview = desk.release;

/** For maps drawn on the page: what their first preview needs is loaded while the map is being made. */
export const warmTerrainPreview = desk.warm;

/** Renders `scene` with the real renderer, in a worker where it can; falls back to `fallback` without WebGL2 or on failure. */
export async function renderTerrainPreview(
    scene: TerrainScene,
    masks: MaskSet,
    fallback: (s: TerrainScene, m: MaskSet) => ImageData,
    cancelled: () => boolean = () => false,
    labels?: { north: string }
): Promise<ImageData> {
    const subject = { scene, masks, labels };

    try {
        const image = (await previewOffPage(subject, cancelled)) ?? (await desk.preview(subject, cancelled));

        if (image) return image;
    } catch (error) {
        if (!cancelled()) console.error('[terrain] preview render failed', error);
    }

    return cancelled() ? new ImageData(1, 1) : fallback(scene, masks);
}
