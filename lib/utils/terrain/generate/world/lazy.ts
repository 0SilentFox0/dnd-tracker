import { runTerrainJob } from '@/lib/workers/terrain-client';
import type { TerrainGenerator } from '@/types/terrain';

type Generated = Awaited<ReturnType<TerrainGenerator>>;

const inline: TerrainGenerator = async (req) => (await import('@/lib/utils/terrain/generate/world')).generateWorld(req);

/** Generates in a worker so the page stays responsive; falls back to loading the generator inline. */
export const generateWorldLazy: TerrainGenerator = async (req) => {
    const job = runTerrainJob({ kind: 'generate', req });

    if (!job) return inline(req);

    try {
        return (await job) as Generated;
    } catch {
        return inline(req);
    }
};
