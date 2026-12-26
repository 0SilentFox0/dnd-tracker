import type { TerrainPost, TerrainWorker } from './terrain-client';
import type { GroundUpdate, MaskUpdate, Scatter, TerrainJob, TerrainJobKind, TerrainJobResults, TerrainJobs, TerrainResult } from './terrain-jobs';

import { encodeOpaqueImage } from '@/lib/utils/canvas/encode-opaque';
import { createPictureDesk } from '@/lib/utils/canvas/terrain/preview/picture';
import { halveBitmaps } from '@/lib/utils/canvas/terrain/settlement/painted/halves';
import { drawStyleCards, drawSwatches } from '@/lib/utils/canvas/terrain/settlement/preview/thumbs';
import { waterField } from '@/lib/utils/canvas/terrain/settlement/water/tex';
import { buffersOf } from '@/lib/utils/canvas/terrain/stamps/auto-columns';
import { scatterColumns } from '@/lib/utils/canvas/terrain/world/scatter/auto-entries';
import { worldWithStamps } from '@/lib/utils/canvas/terrain/world/scatter/world-with-stamps';
import { atOnce } from '@/lib/utils/common/async/in-slices';
import { generateLocationScene } from '@/lib/utils/terrain/generate/settlement/scene';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import { applyDiff } from '@/lib/utils/terrain/mask/tiles';
import { type BlurredChannel, createBlurMemo, isBlank, type MaskPrints } from '@/lib/utils/terrain/world/blur';
import { biomeFields } from '@/lib/utils/terrain/world/stamps/stamp-grade';

function encode({ pixels, w, h, quality }: TerrainJobs['encode']): Promise<Blob> {
    const canvas = new OffscreenCanvas(w, h);

    const ctx = canvas.getContext('2d');

    if (!ctx) throw new Error('no 2d context');

    ctx.putImageData(new ImageData(pixels, w, h), 0, 0);

    return encodeOpaqueImage({ toBlob: (type, q) => canvas.convertToBlob({ type, quality: q }) }, quality);
}

const scatterBuffers = ({ stamps, ground }: Scatter): Transferable[] => [
    ...buffersOf(stamps),
    ...ground.fields.flatMap((field) => (field ? [field.buffer] : [])),
];

/** Buffers made for the answer only; the masks of a scatter and its blurs stay in the worker. */
export function transferOf(value: TerrainResult['value']): Transferable[] {
    if (!value) return [];

    if ('flow' in value) return [value.m.buffer, value.flow.buffer];

    if ('masks' in value) return [...value.masks.data.map((mask) => mask.buffer), ...('scatter' in value ? scatterBuffers(value.scatter) : [])];

    if ('ground' in value) return scatterBuffers(value);

    return [];
}

/** The worker side of the terrain jobs; it keeps a copy of the masks between scatters. */
export function createTerrainRunner() {
    let held: MaskSet | null = null;

    let sent: Float32Array[] | null = null;

    const prints: MaskPrints = new Map();

    function sync(update: MaskUpdate): MaskSet {
        if (update.kind === 'full') {
            held = update.masks;
            sent = null;
            prints.clear();
        } else if (held) {
            applyDiff(held, update.tiles.map((tile) => ({ ...tile, after: tile.before })), 'redo');
            update.tiles.forEach(({ mask }) => prints.delete(mask));
        }

        if (!held) throw new Error('terrain worker: a tile update without masks');

        return held;
    }

    /** A blur of unchanged masks is the same object, so the comparison costs nothing. */
    function groundOf(masks: MaskSet, blurred: BlurredChannel): GroundUpdate {
        const [before, now] = [sent, biomeFields(masks, blurred)];

        sent = now;

        return {
            w: masks.w,
            h: masks.h,
            fields: now.map((field, i) => (field === before?.[i] ? undefined : isBlank(field) ? null : field.slice())),
        };
    }

    /** Renderers of this worker have their own jobs done on the spot. */
    const here: TerrainWorker = {
        holder: null,
        broken: false,
        run: <K extends TerrainJobKind>(build: () => TerrainPost<K>) => Promise.resolve(runner.run(build().job as TerrainJob) as TerrainJobResults[K]),
        dispose: () => undefined,
    };

    const desk = createPictureDesk(() => here);

    const runner = {
        get masks() {
            return held;
        },
        run(job: TerrainJob): TerrainJobResults[TerrainJob['kind']] | Promise<TerrainJobResults['encode' | 'preview' | 'bake' | 'swatches' | 'cards']> {
            if (job.kind === 'generate') return atOnce(worldWithStamps(job.req));

            if (job.kind === 'settlement') return generateLocationScene(job.req, job.params, job.names);

            if (job.kind === 'encode') return encode(job);

            if (job.kind === 'water') return waterField(job.source, job.painted);

            if (job.kind === 'preview' || job.kind === 'bake') {
                halveBitmaps(job.halve);

                return desk[job.kind](job.subject);
            }

            if (job.kind === 'swatches') return drawSwatches(job.style, job.look);

            if (job.kind === 'cards') return drawStyleCards();

            const masks = sync(job.update);

            const blurred = createBlurMemo(masks, prints);

            return { stamps: scatterColumns(masks, job.params, blurred), ground: groundOf(masks, blurred) };
        },
    };

    return runner;
}
