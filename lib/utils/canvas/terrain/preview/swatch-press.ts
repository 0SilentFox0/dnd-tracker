import { createEaselStand } from './easel';

import { loadTerrainAssets } from '@/lib/utils/canvas/terrain/assets';
import type { TerrainRenderer } from '@/lib/utils/canvas/terrain/renderer';
import { whenIdle } from '@/lib/utils/common/async/idle';
import { sharedTerrainWorker } from '@/lib/workers/terrain-client';
import type { TerrainScene } from '@/types/maps/terrain';

export interface SwatchBatch<Id> {
    /** Asked when the batch gets its turn: the one before may have drawn some of them. */
    missing(): readonly Id[];
    px: number;
    scene(id: Id): TerrainScene;
    draw(renderer: TerrainRenderer, id: Id): ImageData | Promise<ImageData>;
    done(id: Id, url: string): void;
    cancelled(): boolean;
}

const pause = () => new Promise<void>((resolve) => void whenIdle(resolve));

const stands: { release(): void }[] = [];

/** Frees the GPU memory of all tool tiles once the running one is drawn. */
export const releaseSwatches = (): void => stands.forEach((stand) => stand.release());

/** Draws tool tiles with one kept renderer, one tile at a time and the page free between them. */
export function createSwatchPress<Id>(): (batch: SwatchBatch<Id>) => Promise<void> {
    const stand = createEaselStand(sharedTerrainWorker);

    let last = Promise.resolve();

    const inTurn = (job: () => void | Promise<void>) => (last = last.then(job));

    stands.push({ release: () => void inTurn(stand.release) });

    async function print({ missing, px, scene, draw, done, cancelled }: SwatchBatch<Id>): Promise<void> {
        const out = document.createElement('canvas');

        out.width = px;
        out.height = px;

        const ctx = out.getContext('2d');

        for (const id of missing()) {
            const easel = ctx && !cancelled() ? stand.of({ w: px, h: px }) : null;

            if (!easel || !(await loadTerrainAssets(easel.renderer, scene(id), easel.assets, cancelled))) return;

            await pause();

            if (cancelled()) return;

            ctx?.putImageData(await draw(easel.renderer, id), 0, 0);
            done(id, out.toDataURL('image/webp'));
            await pause();
        }
    }

    return (batch) =>
        inTurn(() =>
            print(batch).catch((error: unknown) => {
                console.error('[terrain] swatch render failed', error);
                stand.release();
            })
        );
}
