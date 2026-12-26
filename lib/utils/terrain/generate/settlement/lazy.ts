import { painted } from '@/lib/utils/common/async/in-slices';
import { offPage } from '@/lib/utils/terrain/generate/off-page';
import type { LocationGenParams, SettlementNames } from '@/lib/utils/terrain/generate/settlement/params';
import type { TerrainJobResults } from '@/lib/workers/terrain-jobs';
import type { GenerateRequest } from '@/types/maps/terrain';

/** Generates in a worker; without one on the page, where it runs in one piece. */
export const generateLocationLazy = (
    req: GenerateRequest,
    params: LocationGenParams,
    names: SettlementNames,
    signal?: AbortSignal
): Promise<TerrainJobResults['settlement']> =>
    offPage(
        { kind: 'settlement', req, params, names },
        async () => {
            const { generateLocationScene } = await import('@/lib/utils/terrain/generate/settlement/scene');

            // whatever says that the page is busy has to be drawn first
            await painted();
            signal?.throwIfAborted();

            return generateLocationScene(req, params, names);
        },
        signal
    );
