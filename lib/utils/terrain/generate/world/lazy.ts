import { inSlices } from '@/lib/utils/common/in-slices';
import { runTerrainJob } from '@/lib/workers/terrain-client';
import type { TerrainGenerator } from '@/types/terrain';

const onPage: TerrainGenerator = async (req, signal) => {
    const { worldSteps } = await import('@/lib/utils/terrain/generate/world');

    const { scene, masks } = await inSlices(worldSteps(req), signal);

    return { scene, masks };
};

/** Generates in a worker; without one the same generator runs on the page in short slices, slower but never blocking it. */
export const generateWorldLazy: TerrainGenerator = async (req, signal) => {
    const job = runTerrainJob({ kind: 'generate', req }, signal);

    if (!job) return onPage(req, signal);

    try {
        return await job;
    } catch (error) {
        signal?.throwIfAborted();
        console.error('[terrain] the generator worker failed, generating on the page', error);

        return onPage(req, signal);
    }
};
