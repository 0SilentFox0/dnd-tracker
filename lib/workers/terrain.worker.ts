import { generateWorld } from '@/lib/utils/terrain/generate/world';
import { scatterAutoStamps } from '@/lib/utils/terrain/world/auto-stamps';
import type { TerrainJob, TerrainJobResult } from '@/lib/workers/terrain-jobs';

const ctx = self as unknown as {
    onmessage: ((e: MessageEvent<{ id: number; job: TerrainJob }>) => void) | null;
    postMessage(message: unknown): void;
};

ctx.onmessage = (e) => {
    const { id, job } = e.data;

    try {
        const value: TerrainJobResult =
            job.kind === 'generate'
                ? generateWorld(job.req)
                : scatterAutoStamps(job.masks, job.size, job.seed, job.style, job.worldScale, job.look, job.tone);

        ctx.postMessage({ id, ok: true, value });
    } catch (error) {
        ctx.postMessage({ id, ok: false, error: error instanceof Error ? error.message : String(error) });
    }
};
