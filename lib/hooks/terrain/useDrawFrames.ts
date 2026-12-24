import { useCallback, useRef } from 'react';

import type { TerrainRenderer } from '@/lib/utils/canvas/terrain/renderer';
import type { TerrainView } from '@/lib/utils/canvas/terrain/renderer-types';
import { subscribe } from '@/lib/utils/canvas/ticker';

const ANIM_FPS = 24;

const ORIGIN: TerrainView = { x: 0, y: 0, zoom: 1 };

/** When the scene is drawn: on demand, one draw per animation frame however many requests arrive, and by the animation loop. */
export function useDrawFrames(usable: () => TerrainRenderer | null) {
    const viewRef = useRef<TerrainView | null>(null);

    const frameRef = useRef(0);

    const animStart = useRef(0);

    const animating = useRef(false);

    const scheduleDraw = useCallback(() => {
        if (frameRef.current) return;

        frameRef.current = requestAnimationFrame(() => {
            frameRef.current = 0;

            const view = viewRef.current ?? ORIGIN;

            if (animating.current) usable()?.draw(view, (performance.now() - animStart.current) / 1000);
            else usable()?.draw(view);
        });
    }, [usable]);

    const drawView = useCallback(
        (view: TerrainView) => {
            viewRef.current = view;
            scheduleDraw();
        },
        [scheduleDraw]
    );

    const cancelDraw = useCallback(() => {
        cancelAnimationFrame(frameRef.current);
        frameRef.current = 0;
    }, []);

    /** Starts the loop of moving water and clouds; returns its stop. */
    const animate = useCallback(() => {
        animating.current = true;
        animStart.current = performance.now();

        const unsubscribe = subscribe(
            (now) => usable()?.draw(viewRef.current ?? ORIGIN, (now - animStart.current) / 1000),
            { fps: ANIM_FPS }
        );

        return () => {
            unsubscribe();
            animating.current = false;
        };
    }, [usable]);

    return { scheduleDraw, drawView, cancelDraw, animate };
}
