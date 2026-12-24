'use client';

import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';

import { useDrawFrames } from './useDrawFrames';

import { useReducedMotion, useWebglContext } from '@/lib/hooks/common';
import { createTerrainAssetCache, loadPlacedStamps, loadTerrainAssets } from '@/lib/utils/canvas/terrain/assets';
import { createTerrainRenderer, type TerrainRenderer } from '@/lib/utils/canvas/terrain/renderer';
import type { DirtyRect } from '@/lib/utils/terrain/mask/brush';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainScene } from '@/types/terrain';

/**
 * Renderer lifecycle for the editor: coalesced draws, the world animation loop, asset loading, the WebGL fallback flag
 * and a rebuild after the context is lost (scene and masks live in memory, so edits survive it).
 */
export function useTerrainRender(canvasRef: RefObject<HTMLCanvasElement | null>, masks: MaskSet) {
    const rendererRef = useRef<TerrainRenderer | null>(null);

    const assets = useRef(createTerrainAssetCache());

    const reducedMotion = useReducedMotion();

    const north = useTranslations('terrain.location')('compassNorth');

    const [animated, setAnimated] = useState(false);

    const { lost, generation } = useWebglContext(canvasRef);

    const [renderer, setRenderer] = useState<TerrainRenderer | null>(null);

    /** The context generation `renderer` was created for. */
    const [builtFor, setBuiltFor] = useState(0);

    /** The renderer that already holds the scene, its textures and the masks. */
    const [filled, setFilled] = useState<TerrainRenderer | null>(null);

    const [noWebgl, setNoWebgl] = useState(false);

    const usable = useCallback(() => (rendererRef.current?.lost ? null : rendererRef.current), []);

    const { scheduleDraw, drawView, cancelDraw, animate } = useDrawFrames(usable);

    const redraw = useCallback(
        (scene: TerrainScene, dirty?: DirtyRect | null, full = true, settle = false, touched?: readonly number[]) => {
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
        [masks, scheduleDraw, usable]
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

    /** The scene whose stamps are on the picture or about to be. */
    const latest = useRef<TerrainScene | null>(null);

    const queued = useRef(false);

    /** Draws the stamps of an unfinished stroke; the points of one pointer event cost one update. */
    const showStamps = useCallback(
        (scene: TerrainScene) => {
            latest.current = scene;

            if (queued.current) return;

            queued.current = true;

            const show = () => {
                const current = usable();

                if (!current || !latest.current) return;

                current.setStamps(latest.current.stamps, assets.current.stamps);
                scheduleDraw();
            };

            queueMicrotask(() => {
                queued.current = false;
                show();

                if (latest.current) void loadPlacedStamps(latest.current, assets.current)?.then(show);
            });
        },
        [scheduleDraw, usable]
    );

    // Created in an effect so StrictMode's mount/unmount/mount re-creates it on the same canvas.
    useEffect(() => {
        const canvas = canvasRef.current;

        if (!canvas || lost) return;

        const cache = assets.current;

        const created = createTerrainRenderer(canvas);

        rendererRef.current = created;
        setRenderer(created);
        setBuiltFor(generation);
        // after a lost context the editor may hold unsaved edits: it waits instead of giving way to the fallback
        setNoWebgl(!created && generation === 0);

        return () => {
            cancelDraw();
            created?.dispose();
            rendererRef.current = null;
            cache.textures.clear();
        };
    }, [canvasRef, lost, generation, cancelDraw]);

    useEffect(() => {
        if (animated && !reducedMotion && renderer) return animate();
    }, [animated, reducedMotion, renderer, animate]);

    useEffect(() => {
        if (!renderer) return;

        renderer.setSettlementLabels({ north });
        scheduleDraw();
    }, [renderer, north, scheduleDraw]);

    const syncScene = useCallback(
        (scene: TerrainScene) => {
            if (!renderer) return;

            latest.current = scene;

            let cancelled = false;

            loadTerrainAssets(renderer, scene, assets.current, () => cancelled)
                .then((done) => {
                    if (!done) return;

                    // a stroke may have gone further while the images were loading
                    if (latest.current && latest.current !== scene) renderer.setStamps(latest.current.stamps, assets.current.stamps);

                    // loadTerrainAssets already ran setScene; masks are uploaded once, later edits arrive through redraw
                    if (!renderer.hasMasks(masks)) renderer.uploadMasks(masks);

                    setFilled(renderer);

                    renderer.settleAsync(() => {
                        scheduleDraw();
                        setAnimated(renderer.animated);
                    });
                })
                .catch((error: unknown) => {
                    console.error('[terrain] asset load failed', error);

                    if (!cancelled && !renderer.lost && builtFor === 0) setNoWebgl(true);
                });

            return () => {
                cancelled = true;
            };
        },
        [renderer, builtFor, masks, scheduleDraw]
    );

    const restoring = lost || builtFor !== generation || (generation > 0 && (!renderer || filled !== renderer));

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
