'use client';

import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';

import { useWebglContext } from './useWebglContext';

import { useReducedMotion } from '@/lib/hooks/common';
import { createTerrainAssetCache, loadTerrainAssets } from '@/lib/utils/canvas/terrain/assets';
import { createTerrainRenderer, type TerrainRenderer } from '@/lib/utils/canvas/terrain/renderer';
import { subscribe } from '@/lib/utils/canvas/ticker';
import { type DirtyRect, unionRects } from '@/lib/utils/terrain/mask/brush';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { Viewport } from '@/lib/utils/terrain/viewport';
import type { TerrainScene } from '@/types/terrain';

const ANIM_FPS = 24;

const ORIGIN: Viewport = { x: 0, y: 0, zoom: 1 };

/**
 * Renderer lifecycle for the editor: coalesced draws, the world animation loop, asset loading, the WebGL fallback flag
 * and a rebuild after the context is lost (scene and masks live in memory, so edits survive it).
 */
export function useTerrainRender(canvasRef: RefObject<HTMLCanvasElement | null>, masks: MaskSet) {
    const rendererRef = useRef<TerrainRenderer | null>(null);

    const assets = useRef(createTerrainAssetCache());

    const viewRef = useRef<Viewport | null>(null);

    const frameRef = useRef(0);

    const animStart = useRef(0);

    const animating = useRef(false);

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

    const pendingUpload = useRef<{ rect: DirtyRect | null; masks: Set<number> } | null>(null);

    const usable = useCallback(() => (rendererRef.current?.lost ? null : rendererRef.current), []);

    const flushUpload = useCallback(() => {
        const queued = pendingUpload.current;

        if (!queued) return;

        pendingUpload.current = null;
        usable()?.uploadMasks(masks, queued.rect, [...queued.masks]);
    }, [masks, usable]);

    const drawNow = useCallback(() => {
        flushUpload();

        const view = viewRef.current ?? ORIGIN;

        if (animating.current) usable()?.draw(view, (performance.now() - animStart.current) / 1000);
        else usable()?.draw(view);
    }, [flushUpload, usable]);

    // One draw per animation frame however many pointer events or uploads arrive.
    const scheduleDraw = useCallback(() => {
        if (frameRef.current) return;

        frameRef.current = requestAnimationFrame(() => {
            frameRef.current = 0;
            drawNow();
        });
    }, [drawNow]);

    const drawView = useCallback(
        (view: Viewport) => {
            viewRef.current = view;
            scheduleDraw();
        },
        [scheduleDraw]
    );

    const redraw = useCallback(
        (scene: TerrainScene, dirty?: DirtyRect | null, full = true, settle = false, touched?: readonly number[]) => {
            const current = usable();

            if (!current) return;

            // Strokes queue their rect; one sub-upload per frame covers every pointer event in it.
            if (!full && !settle && dirty && touched) {
                const queued = pendingUpload.current;

                pendingUpload.current = {
                    rect: unionRects(queued?.rect ?? null, dirty),
                    masks: new Set([...(queued?.masks ?? []), ...touched]),
                };
                scheduleDraw();

                return;
            }

            flushUpload();

            try {
                if (full) current.setScene(scene, new Map());
            } catch (error) {
                console.error('[terrain] setScene failed', error);

                if (!current.lost) setNoWebgl(true);

                return;
            }

            current.uploadMasks(masks, dirty);

            if (settle) current.settle();

            scheduleDraw();
        },
        [masks, scheduleDraw, flushUpload, usable]
    );

    const settle = useCallback(() => {
        const current = usable();

        if (!current) return;

        flushUpload();

        // stamps arrive from a worker later; a first painted water stroke starts the animation loop
        current.settleAsync(() => {
            scheduleDraw();
            setAnimated(current.animated);
        });
    }, [scheduleDraw, flushUpload, usable]);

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
            cancelAnimationFrame(frameRef.current);
            frameRef.current = 0;
            created?.dispose();
            rendererRef.current = null;
            pendingUpload.current = null;
            cache.textures.clear();
        };
    }, [canvasRef, lost, generation]);

    useEffect(() => {
        const live = animated && !reducedMotion && !!renderer;

        animating.current = live;

        if (!live) return;

        animStart.current = performance.now();

        const unsubscribe = subscribe(
            (now) => usable()?.draw(viewRef.current ?? ORIGIN, (now - animStart.current) / 1000),
            { fps: ANIM_FPS }
        );

        return () => {
            unsubscribe();
            animating.current = false;
        };
    }, [animated, reducedMotion, renderer, usable]);

    useEffect(() => {
        if (!renderer) return;

        renderer.setSettlementLabels({ north });
        scheduleDraw();
    }, [renderer, north, scheduleDraw]);

    const syncScene = useCallback(
        (scene: TerrainScene) => {
            if (!renderer) return;

            let cancelled = false;

            loadTerrainAssets(renderer, scene, assets.current, () => cancelled)
                .then((done) => {
                    if (!done) return;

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
        drawView,
        redraw,
        settle,
        syncScene,
    };
}
