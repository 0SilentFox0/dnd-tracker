import { createEaselStand } from './easel';

import { loadTerrainAssets } from '@/lib/utils/canvas/terrain/assets';
import { bakeAnimMask, type BakeOutput, bakeTerrainImage } from '@/lib/utils/canvas/terrain/bake/bake';
import type { TerrainRenderer } from '@/lib/utils/canvas/terrain/renderer';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainWorker } from '@/lib/workers/terrain-client';
import type { TerrainScene } from '@/types/maps/terrain';

export interface PictureSubject {
    scene: TerrainScene;
    masks: MaskSet;
    labels?: { north: string };
}

export interface BakedMap {
    image: BakeOutput;
    /** Null when nothing on the map moves. */
    anim: Blob | null;
}

/** Pictures are read from a buffer of their own, the canvas is never drawn on. */
const CANVAS = { w: 1, h: 1 };

export interface PictureDesk {
    /** Gets the programs, textures and pictures of maps like `scene` ready; what fails is left to the picture itself. */
    warm(scene: TerrainScene, cancelled?: () => boolean): Promise<void>;
    /** The map at the size of its scene; null without WebGL2 or when it is `cancelled`. */
    preview(subject: PictureSubject, cancelled?: () => boolean): Promise<ImageData | null>;
    /** The files of a map; null without WebGL2. */
    bake(subject: PictureSubject): Promise<BakedMap | null>;
    /** Frees the GPU memory. */
    release(): void;
}

/** Pictures of whole maps by a renderer of its own, one at a time. */
export function createPictureDesk(worker: () => TerrainWorker): PictureDesk {
    const stand = createEaselStand(worker);

    let last: Promise<unknown> = Promise.resolve();

    function inTurn<T>(job: () => Promise<T>): Promise<T> {
        const turn = last.then(job);

        last = turn.catch(() => stand.release());

        return turn;
    }

    /** The renderer with the scene and its textures. */
    async function prepare({ scene, labels }: Omit<PictureSubject, 'masks'>, cancelled: () => boolean): Promise<TerrainRenderer | null> {
        const easel = cancelled() ? null : stand.of(CANVAS);

        if (!easel) return null;

        const { renderer, assets } = easel;

        if (labels) renderer.setSettlementLabels(labels);

        return (await loadTerrainAssets(renderer, scene, assets, cancelled)) ? renderer : null;
    }

    return {
        warm: (scene, cancelled = () => false) =>
            inTurn(() => prepare({ scene }, cancelled)).then(
                () => undefined,
                () => undefined
            ),
        preview: (subject, cancelled = () => false) =>
            inTurn(async () => {
                const renderer = await prepare(subject, cancelled);

                if (!renderer) return null;

                const { scene, masks } = subject;

                renderer.uploadMasks(masks);
                await renderer.settleAsync(() => undefined);

                if (!cancelled()) await renderer.prepareStamps();

                return cancelled() ? null : renderer.readPixels(scene.size.w, scene.size.h, { topAlpha: false });
            }),
        bake: (subject) =>
            inTurn(async () => {
                const renderer = await prepare(subject, () => false);

                if (!renderer) return null;

                const { scene, masks } = subject;

                const image = await bakeTerrainImage({ renderer, scene, masks });

                return { image, anim: await bakeAnimMask(scene, masks, renderer) };
            }),
        release: stand.release,
    };
}
