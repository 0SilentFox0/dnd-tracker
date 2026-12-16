'use client';

import { useEffect, useMemo, useRef } from 'react';

import { createSlideFx, type SlideFx } from './slide-fx';
import { SLIDE_FX_MAX_DPR, type SlideFxEffect } from './types';

import { fitCanvas } from '@/lib/utils/canvas/canvas-size';
import { subscribe } from '@/lib/utils/canvas/ticker';

export function useSlideFx(
    canvas: HTMLCanvasElement | null,
    effects: readonly SlideFxEffect[],
    opts: { running: boolean; density: number }
) {
    const { running, density } = opts;

    const fxRef = useRef<SlideFx | null>(null);

    const effectsKey = JSON.stringify(effects);

    const stable = useMemo(
        () => JSON.parse(effectsKey) as SlideFxEffect[],
        [effectsKey]
    );

    const stableRef = useRef(stable);

    useEffect(() => {
        stableRef.current = stable;
    }, [stable]);

    useEffect(() => {
        if (!canvas) return;

        const g = canvas.getContext('2d');

        if (!g) return;

        const fx = createSlideFx(canvas, { density });

        fxRef.current = fx;
        fx.set(stableRef.current);

        const observer = new ResizeObserver(([entry]) => {
            const { width, height } = entry.contentRect;

            const dpr = fitCanvas(
                canvas,
                width,
                height,
                Math.min(window.devicePixelRatio || 1, SLIDE_FX_MAX_DPR)
            );

            g.setTransform(dpr, 0, 0, dpr, 0, 0);
            fx.resize({ width, height });
            fx.draw(0);
        });

        observer.observe(canvas);

        return () => {
            observer.disconnect();
            fx.destroy();
            fxRef.current = null;
        };
    }, [canvas, density]);

    useEffect(() => {
        fxRef.current?.set(stable);
        fxRef.current?.draw(0);
    }, [stable]);

    useEffect(() => {
        const fx = fxRef.current;

        if (!fx || !running) return;

        return subscribe((_, dt) => fx.draw(Math.min(dt, 0.1)), { fps: 30 });
    }, [canvas, density, running]);
}
