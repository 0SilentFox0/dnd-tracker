import { runTerrainJob } from '@/lib/workers/terrain-client';
import type { TerrainJobKind, TerrainJobOf, TerrainJobResults } from '@/lib/workers/terrain-jobs';

/** Generates in a worker; without one, or when it fails, `onPage` makes the same map on the page. */
export async function offPage<K extends TerrainJobKind>(
    job: TerrainJobOf<K>,
    onPage: () => Promise<TerrainJobResults[K]>,
    signal?: AbortSignal
): Promise<TerrainJobResults[K]> {
    const running = runTerrainJob(job, signal);

    if (!running) return onPage();

    try {
        return await running;
    } catch (error) {
        signal?.throwIfAborted();
        console.error('[terrain] the generator worker failed, generating on the page', error);

        return onPage();
    }
}
