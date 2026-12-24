import { inSlices } from '@/lib/utils/common/in-slices';
import { offPage } from '@/lib/utils/terrain/generate/off-page';
import type { TerrainGenerator } from '@/types/terrain';

/** Generates in a worker; without one the same generator runs on the page in short slices, slower but never blocking it. */
export const generateWorldLazy: TerrainGenerator = (req, signal) =>
    offPage(
        { kind: 'generate', req },
        async () => {
            const { worldSteps } = await import('@/lib/utils/terrain/generate/world');

            const { scene, masks } = await inSlices(worldSteps(req), signal);

            return { scene, masks };
        },
        signal
    );
