import { bakeAnimMask, bakeTerrainImage, encodeWebp, type FrameEncoder } from './bake';

import type { BakedMap, PictureSubject } from '@/lib/utils/canvas/terrain/preview/picture';
import type { TerrainRenderer } from '@/lib/utils/canvas/terrain/renderer';
import { bakeOffPage } from '@/lib/workers/picture-client';
import { sharedTerrainWorker } from '@/lib/workers/terrain-client';

/** Encodes in the worker, which takes the pixels over; where that is impossible or fails they are read again for this thread. */
export const encodeOffPage: FrameEncoder = async (read, quality) => {
    const job = typeof OffscreenCanvas === 'undefined'
        ? null
        : sharedTerrainWorker().run<'encode'>(() => {
            const { data, width: w, height: h } = read();

            const pixels = data as Uint8ClampedArray<ArrayBuffer>;

            return { job: { kind: 'encode', pixels, w, h, quality }, transfer: [pixels.buffer] };
        });

    return (await job?.catch(() => null)) ?? encodeWebp(read, quality);
};

/** The files of a map, drawn in a worker where it can; `renderer` is the one of the editor, with the textures of the scene. */
export async function bakeMap(subject: PictureSubject, renderer: TerrainRenderer): Promise<BakedMap> {
    const made = await bakeOffPage(subject);

    if (made) return made;

    const { scene, masks } = subject;

    const image = await bakeTerrainImage({ renderer, scene, masks, encode: encodeOffPage });

    return { image, anim: await bakeAnimMask(scene, masks, renderer) };
}
