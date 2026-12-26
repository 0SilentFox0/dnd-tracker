'use client';

import {
    type RefObject,
    useCallback,
    useEffect,
    useRef,
    useState,
} from 'react';
import { useTranslations } from 'next-intl';

import { useRendererLife } from './useRendererLife';
import { useStrokeStamps } from './useStrokeStamps';

import { useFogQuality } from '@/lib/hooks/common';
import {
    createTerrainAssetCache,
    loadTerrainAssets,
} from '@/lib/utils/canvas/terrain/assets';
import type { TerrainRenderer } from '@/lib/utils/canvas/terrain/renderer';
import type { DirtyRect } from '@/lib/utils/terrain/mask/brush';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainScene } from '@/types/maps/terrain';

/**
 * The picture of the editor: coalesced draws, the world animation loop, asset loading, the WebGL fallback flag
 * and a refill after the context is lost (scene and masks live in memory, so edits survive it).
 */
export function useTerrainRender(
    canvasRef: RefObject<HTMLCanvasElement | null>,
    masks: MaskSet
) {
    const assets = useRef(createTerrainAssetCache());

    // a weak device or a modest phone gets the still picture
    const moving = useFogQuality({ trackHidden: false }) === 'live';

    const north = useTranslations('terrain.location')('compassNorth');

    const [animated, setAnimated] = useState(false);

    /** The renderer that already holds the scene, its textures and the masks. */
    const [filled, setFilled] = useState<TerrainRenderer | null>(null);

    const {
        renderer,
        usable,
        context,
        noWebgl,
        setNoWebgl,
        frames: { scheduleDraw, drawView, animate },
    } = useRendererLife(canvasRef, assets);

    const redraw = useCallback(
        (
            scene: TerrainScene,
            dirty?: DirtyRect | null,
            full = true,
            settle = false,
            touched?: readonly number[]
        ) => {
            const current = usable();

            if (!current) return;

            try {
                if (full) current.setScene(scene, new Map());
            } catch (error) {
                console.error('[terrain] setScene failed', error);

                if (!current.lost) setNoWebgl(true);

                return;
            }

            current.uploadMasks(masks, dirty, touched);

            if (settle) current.settle();

            scheduleDraw();
        },
        [masks, scheduleDraw, usable, setNoWebgl]
    );

    const settle = useCallback(() => {
        const current = usable();

        if (!current) return;

        // stamps arrive from a worker later; a first painted water stroke starts the animation loop
        current.settleAsync(() => {
            scheduleDraw();
            setAnimated(current.animated);
        });
    }, [scheduleDraw, usable]);

    const { latestRef, showStamps } = useStrokeStamps(
        usable,
        assets,
        scheduleDraw
    );

    useEffect(() => {
        if (animated && moving && renderer) return animate();
    }, [animated, moving, renderer, animate]);

    useEffect(() => {
        if (!renderer) return;

        renderer.setSettlementLabels({ north });
        scheduleDraw();
    }, [renderer, north, scheduleDraw]);

    const syncScene = useCallback(
        (scene: TerrainScene) => {
            if (!renderer) return;

            latestRef.current = scene;

            let cancelled = false;

            loadTerrainAssets(renderer, scene, assets.current, () => cancelled)
                .then(async (done) => {
                    if (!done) return;

                    // a stroke may have gone further while the images were loading
                    if (latestRef.current && latestRef.current !== scene)
                        renderer.setStamps(
                            latestRef.current.stamps,
                            assets.current.stamps
                        );

                    // loadTerrainAssets already ran setScene; masks are uploaded once, later edits arrive through redraw
                    if (!renderer.hasMasks(masks)) renderer.uploadMasks(masks);

                    renderer.settleAsync(() => {
                        scheduleDraw();
                        setAnimated(renderer.animated);
                    });

                    await renderer.painted();

                    if (!cancelled) setFilled(renderer);
                })
                .catch((error: unknown) => {
                    console.error('[terrain] asset load failed', error);

                    if (!cancelled && !renderer.lost && context.builtFor === 0)
                        setNoWebgl(true);
                });

            return () => {
                cancelled = true;
            };
        },
        [renderer, context.builtFor, masks, scheduleDraw, latestRef, setNoWebgl]
    );

    const restoring =
        context.replaced ||
        (context.generation > 0 && (!renderer || filled !== renderer));

    return {
        /** Null while the context is lost or the new renderer is still being filled. */
        renderer: restoring ? null : renderer,
        noWebgl,
        contextLost: restoring && !noWebgl,
        /** The first picture is still being prepared: textures, programs and masks. */
        loading: !restoring && !noWebgl && (!renderer || filled !== renderer),
        drawView,
        redraw,
        settle,
        syncScene,
        showStamps,
    };
}
