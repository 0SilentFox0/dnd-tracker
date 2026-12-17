import type { TerrainGenerator } from '@/lib/hooks/terrain';

/** Loads the generator on first use so it stays out of the editor chunk. */
export const generateWorldLazy: TerrainGenerator = async (req) =>
    (await import('@/lib/utils/terrain/generate/world')).generateWorld(req);
