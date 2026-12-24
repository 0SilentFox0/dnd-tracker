import type { MaskUpdate, TerrainJob, TerrainJobResults, TerrainJobs } from './terrain-jobs';

import { encodeOpaqueImage } from '@/lib/utils/canvas/encode-opaque';
import { waterField } from '@/lib/utils/canvas/terrain/settlement/water-tex';
import { generateLocationScene } from '@/lib/utils/terrain/generate/settlement/scene';
import { generateWorld } from '@/lib/utils/terrain/generate/world';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import { applyDiff } from '@/lib/utils/terrain/mask/tiles';
import { scatterAutoStamps } from '@/lib/utils/terrain/world/auto-stamps';

function encode({ pixels, w, h, quality }: TerrainJobs['encode']): Promise<Blob> {
    const canvas = new OffscreenCanvas(w, h);

    const ctx = canvas.getContext('2d');

    if (!ctx) throw new Error('no 2d context');

    ctx.putImageData(new ImageData(pixels, w, h), 0, 0);

    return encodeOpaqueImage({ toBlob: (type, q) => canvas.convertToBlob({ type, quality: q }) }, quality);
}

/** The worker side of the terrain jobs; it keeps a copy of the masks between scatters. */
export function createTerrainRunner() {
    let held: MaskSet | null = null;

    function sync(update: MaskUpdate): MaskSet {
        if (update.kind === 'full') held = update.masks;
        else if (held) applyDiff(held, update.tiles.map((tile) => ({ ...tile, after: tile.before })), 'redo');

        if (!held) throw new Error('terrain worker: a tile update without masks');

        return held;
    }

    return {
        get masks() {
            return held;
        },
        run(job: TerrainJob): TerrainJobResults[TerrainJob['kind']] | Promise<Blob> {
            if (job.kind === 'generate') return generateWorld(job.req);

            if (job.kind === 'settlement') return generateLocationScene(job.req, job.params, job.names);

            if (job.kind === 'encode') return encode(job);

            if (job.kind === 'water') return waterField(job.source, job.painted);

            const { size, seed, style, worldScale, look, tone } = job.params;

            return scatterAutoStamps(sync(job.update), size, seed, style, worldScale, look, tone);
        },
    };
}
