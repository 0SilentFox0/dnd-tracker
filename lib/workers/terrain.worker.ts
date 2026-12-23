import '@/lib/zod/jitless';
import { generateWorld } from '@/lib/utils/terrain/generate/world';
import { scatterAutoStamps } from '@/lib/utils/terrain/world/auto-stamps';
import type { TerrainJob, TerrainJobResult } from '@/lib/workers/terrain-jobs';

self.addEventListener('message', (e: MessageEvent<{ id: number; job: TerrainJob }>) => {
    const { id, job } = e.data;

    try {
        const value: TerrainJobResult =
            job.kind === 'generate'
                ? generateWorld(job.req)
                : scatterAutoStamps(job.masks, job.size, job.seed, job.style, job.worldScale, job.look, job.tone);

        self.postMessage({ id, ok: true, value });
    } catch (error) {
        self.postMessage({ id, ok: false, error: error instanceof Error ? error.message : String(error) });
    }
});
