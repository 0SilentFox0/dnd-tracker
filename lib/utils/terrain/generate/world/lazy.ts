import { keepScatter } from '@/lib/utils/canvas/terrain/world/ready-scatter';
import { inSlices } from '@/lib/utils/common/in-slices';
import { offPage } from '@/lib/utils/terrain/generate/off-page';
import type { TerrainGenerator } from '@/types/terrain';

/** Generates in a worker; without one the same generator runs on the page in short slices, slower but never blocking it. */
export const generateWorldLazy: TerrainGenerator = async (req, signal) => {
    const { scene, masks, scatter } = await offPage(
        { kind: 'generate', req },
        async () => {
            const { worldSteps } = await import('@/lib/utils/terrain/generate/world');

            return inSlices(worldSteps(req), signal);
        },
        signal
    );

    if (scatter) keepScatter({ scene, masks }, scatter);

    return { scene, masks };
};
