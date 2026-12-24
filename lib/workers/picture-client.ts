import type { PictureSubject } from '@/lib/utils/canvas/terrain/picture';
import { createSharedWorker } from '@/lib/workers/terrain-client';
import type { TerrainJobResults, TerrainJobs } from '@/lib/workers/terrain-jobs';

/** Apart from the generator, which is stopped by killing its worker: a renderer is dear to start. */
const pictureWorker = createSharedWorker();

let unable = false;

type PictureKind = 'preview' | 'bake' | 'swatches' | 'cards';

/** What a worker can draw without a page; null when the page has to do it. */
export async function drawnOffPage<K extends PictureKind>(kind: K, params: TerrainJobs[K]): Promise<TerrainJobResults[K] | null> {
    if (typeof OffscreenCanvas === 'undefined') return null;

    const job = pictureWorker().run<K>(() => ({ job: { kind, ...params } }));

    if (!job) return null;

    try {
        const made = await job;

        unable ||= !made;

        return made;
    } catch (error) {
        console.error('[terrain] the picture worker failed, drawing on the page', error);

        return null;
    }
}

/** A whole map drawn in a worker; null when the page has to draw it. */
export async function pictureOffPage<K extends 'preview' | 'bake'>(kind: K, subject: PictureSubject): Promise<TerrainJobResults[K] | null> {
    // worlds and battle maps give their images straight to the GPU, which treats the bitmaps of a worker in another way
    return subject.scene.mode === 'location' && !unable ? drawnOffPage(kind, { subject }) : null;
}
