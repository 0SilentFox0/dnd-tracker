import type { PictureSubject } from '@/lib/utils/canvas/terrain/preview/picture';
import { elementsAreHalved } from '@/lib/utils/canvas/terrain/settlement/painted/halves';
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

let previews: Promise<unknown> = Promise.resolve();

/** Previews wait here and not in the worker, which would draw also those that were given up. */
function previewInTurn(subject: PictureSubject, cancelled: () => boolean): Promise<TerrainJobResults['preview'] | null> {
    const turn = Promise.all([elementsAreHalved(), previews]).then(([halve]) => (cancelled() ? null : drawnOffPage('preview', { subject, halve })));

    previews = turn;

    return turn;
}

// worlds and battle maps give their images straight to the GPU, which treats the bitmaps of a worker in another way
const drawable = ({ scene }: PictureSubject) => scene.mode === 'location' && !unable;

/** A small picture of a map drawn in a worker; null when the page has to draw it, or when it is `cancelled`. */
export const previewOffPage = async (subject: PictureSubject, cancelled: () => boolean) => (drawable(subject) ? previewInTurn(subject, cancelled) : null);

/** The files of a map made in a worker; null when the page has to make them. */
export const bakeOffPage = async (subject: PictureSubject) => (drawable(subject) ? drawnOffPage('bake', { subject, halve: await elementsAreHalved() }) : null);
