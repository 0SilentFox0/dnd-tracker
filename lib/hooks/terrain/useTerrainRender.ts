'use client';

import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';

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

/** Renderer lifecycle for the editor: coalesced draws, the world animation loop, asset loading and the WebGL fallback flag. */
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

    const [renderer, setRenderer] = useState<TerrainRenderer | null>(null);

    const [noWebgl, setNoWebgl] = useState(false);

    const pendingUpload = useRef<{ rect: DirtyRect | null; masks: Set<number> } | null>(null);

    const flushUpload = useCallback(() => {
        const queued = pendingUpload.current;

        if (!queued) return;

        pendingUpload.current = null;
        rendererRef.current?.uploadMasks(masks, queued.rect, [...queued.masks]);
    }, [masks]);

    const drawNow = useCallback(() => {
        flushUpload();

        const view = viewRef.current ?? ORIGIN;

        if (animating.current) rendererRef.current?.draw(view, (performance.now() - animStart.current) / 1000);
        else rendererRef.current?.draw(view);
    }, [flushUpload]);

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
            const current = rendererRef.current;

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
                setNoWebgl(true);

                return;
            }

            current.uploadMasks(masks, dirty);

            if (settle) current.settle();

            scheduleDraw();
        },
        [masks, scheduleDraw, flushUpload]
    );

    const settle = useCallback(() => {
        const current = rendererRef.current;

        if (!current) return;

        flushUpload();

        // stamps arrive from a worker later; a first painted water stroke starts the animation loop
        current.settleAsync(() => {
            scheduleDraw();
            setAnimated(current.animated);
        });
    }, [scheduleDraw, flushUpload]);

    // Created in an effect so StrictMode's mount/unmount/mount re-creates it on the same canvas.
    useEffect(() => {
        const canvas = canvasRef.current;

        if (!canvas) return;

        const cache = assets.current;

        const created = createTerrainRenderer(canvas);

        rendererRef.current = created;
        setRenderer(created);
        setNoWebgl(!created);

        return () => {
            cancelAnimationFrame(frameRef.current);
            frameRef.current = 0;
            created?.dispose();
            rendererRef.current = null;
            cache.textures.clear();
        };
    }, [canvasRef]);

    useEffect(() => {
        const live = animated && !reducedMotion && !!renderer;

        animating.current = live;

        if (!live) return;

        animStart.current = performance.now();

        const unsubscribe = subscribe(
            (now) => renderer.draw(viewRef.current ?? ORIGIN, (now - animStart.current) / 1000),
            { fps: ANIM_FPS }
        );

        return () => {
            unsubscribe();
            animating.current = false;
        };
    }, [animated, reducedMotion, renderer]);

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

                    renderer.settleAsync(() => {
                        scheduleDraw();
                        setAnimated(renderer.animated);
                    });
                })
                .catch((error: unknown) => {
                    console.error('[terrain] asset load failed', error);

                    if (!cancelled) setNoWebgl(true);
                });

            return () => {
                cancelled = true;
            };
    
        },
        [renderer, masks, scheduleDraw]
    );

    return { renderer, rendererRef, noWebgl, drawView, redraw, scheduleDraw, settle, syncScene };
}
