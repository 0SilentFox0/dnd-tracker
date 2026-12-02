import {
    type DependencyList,
    type RefObject,
    useCallback,
    useEffect,
    useRef,
} from 'react';

import {
    acquireCloudMotion,
    type CloudMotion,
} from '@/lib/utils/canvas/fog/cloud-motion';
import type { FogPainter } from '@/lib/utils/canvas/fog/fog-canvas';
import { subscribe } from '@/lib/utils/canvas/ticker';

interface FogCanvasContext {
    canvas: HTMLCanvasElement;
    ctx: CanvasRenderingContext2D;
}

export function useCloudMotion(enabled: boolean) {
    const motionRef = useRef<CloudMotion | null>(null);

    useEffect(() => {
        if (!enabled) return;

        const acquired = acquireCloudMotion();

        motionRef.current = acquired;

        return () => {
            motionRef.current = null;
            acquired?.release();
        };
    }, [enabled]);

    return motionRef;
}

// Owns the ticker subscription and on-screen/visibility gating; `setup` paints the first frame and returns the painter.
export function useFogCanvas(
    canvasRef: RefObject<HTMLCanvasElement | null>,
    setup: (context: FogCanvasContext) => FogPainter | null,
    deps: DependencyList
) {
    const paintRef = useRef<((now: number) => void) | null>(null);

    useEffect(() => {
        const canvas = canvasRef.current;

        const ctx = canvas?.getContext('2d');

        if (!canvas || !ctx) return;

        const painter = setup({ canvas, ctx });

        if (!painter) return;

        let unsubscribe: (() => void) | null = null;

        let onScreen = true;

        const running = () => onScreen && !document.hidden;

        const stop = () => {
            unsubscribe?.();
            unsubscribe = null;
        };

        const schedule = () => {
            if (unsubscribe || !running()) return;

            unsubscribe = subscribe(
                (now) => {
                    if (!running()) {
                        stop();

                        return;
                    }

                    if (painter.paint(now) === false) stop();
                },
                { fps: 30 }
            );
        };

        paintRef.current = (now) => {
            if (running()) painter.paint(now);
        };

        if (painter.animate) schedule();

        const resume = () => {
            if (running()) schedule();
        };

        const observer =
            typeof IntersectionObserver === 'undefined'
                ? null
                : new IntersectionObserver((entries) => {
                      onScreen =
                          entries[entries.length - 1]?.isIntersecting ?? true;
                      resume();
                  });

        observer?.observe(canvas);
        document.addEventListener('visibilitychange', resume);

        return () => {
            paintRef.current = null;
            stop();
            observer?.disconnect();
            document.removeEventListener('visibilitychange', resume);
        };
        // Callers pass the dependency list explicitly; `setup` closes over it.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [canvasRef, ...deps]);

    return useCallback(() => paintRef.current?.(performance.now()), []);
}
