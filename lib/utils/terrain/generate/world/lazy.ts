import { keepScatter } from '@/lib/utils/canvas/terrain/world/scatter/ready-scatter';
import { inSlices } from '@/lib/utils/common/async/in-slices';
import { offPage } from '@/lib/utils/terrain/generate/off-page';
import type { TerrainGenerator } from '@/types/maps/terrain';

/** Generates in a worker; without one the same generator runs on the page in short slices, slower but never blocking it. */
export const generateWorldLazy: TerrainGenerator = async (req, signal) => {
    const { scene, masks, scatter } = await offPage(
        { kind: 'generate', req },
        async () => {
            const { worldWithStamps } = await import('@/lib/utils/canvas/terrain/world/scatter/world-with-stamps');

            return inSlices(worldWithStamps(req), signal);
        },
        signal
    );

    keepScatter({ scene, masks }, scatter);

    return { scene, masks };
};
