import { scatterColumns } from '@/lib/utils/canvas/terrain/world/scatter/auto-entries';
import { scatterParamsOf } from '@/lib/utils/canvas/terrain/world/scatter/key';
import { worldSteps } from '@/lib/utils/terrain/generate/world';
import { isBlank } from '@/lib/utils/terrain/world/blur';
import { biomeFields } from '@/lib/utils/terrain/world/stamps/stamp-grade';
import type { TerrainJobResults, TerrainJobs } from '@/lib/workers/terrain-jobs';

/** A generated world with its automatic stamps, which take the fields the generator leaves; yields between the parts. */
export function* worldWithStamps(req: TerrainJobs['generate']['req']): Generator<void, TerrainJobResults['generate']> {
    const { scene, masks, blurred } = yield* worldSteps(req);

    yield;

    const fields = biomeFields(masks, blurred).map((field) => (isBlank(field) ? null : field));

    yield;

    return { scene, masks, scatter: { stamps: scatterColumns(masks, scatterParamsOf(scene), blurred), ground: { w: masks.w, h: masks.h, fields } } };
}
