import { type RefObject, useCallback, useRef } from 'react';

import { loadPlacedStamps, type TerrainAssetCache } from '@/lib/utils/canvas/terrain/assets';
import type { TerrainRenderer } from '@/lib/utils/canvas/terrain/renderer';
import type { TerrainScene } from '@/types/maps/terrain';

/** Draws the stamps of an unfinished stroke past React; the points of one pointer event cost one update. */
export function useStrokeStamps(usable: () => TerrainRenderer | null, assets: RefObject<TerrainAssetCache>, scheduleDraw: () => void) {
    /** The scene whose stamps are on the picture or about to be. */
    const latestRef = useRef<TerrainScene | null>(null);

    const queued = useRef(false);

    const showStamps = useCallback(
        (scene: TerrainScene) => {
            latestRef.current = scene;

            if (queued.current) return;

            queued.current = true;

            const show = () => {
                const current = usable();

                if (!current || !latestRef.current) return;

                current.setStamps(latestRef.current.stamps, assets.current.stamps);
                scheduleDraw();
            };

            queueMicrotask(() => {
                queued.current = false;
                show();

                if (latestRef.current) void loadPlacedStamps(latestRef.current, assets.current)?.then(show);
            });
        },
        [assets, scheduleDraw, usable]
    );

    return { latestRef, showStamps };
}
