'use client';

import { useEffect, useRef, useState } from 'react';

import { BAKE_TIME, WORLD_REF_EDGE } from '@/lib/constants/terrain/world-channels';
import { useReducedMotion } from '@/lib/hooks/common';
import { useWebglContext, type WorldAnimMask } from '@/lib/hooks/terrain';
import { createWorldAnimRenderer, type WorldAnimRenderer } from '@/lib/utils/canvas/terrain/world/anim-renderer';
import { subscribe } from '@/lib/utils/canvas/ticker';

const FPS = 24;

interface Props {
    mask: WorldAnimMask;
    style: 'color' | 'ink';
    width: number;
    height: number;
}

export function WorldAnimLayer({ mask, style, width, height }: Props) {
    const reduced = useReducedMotion();

    const canvasRef = useRef<HTMLCanvasElement | null>(null);

    const rendererRef = useRef<WorldAnimRenderer | null>(null);

    const { lost, generation } = useWebglContext(canvasRef);

    const [failed, setFailed] = useState(false);

    const k = Math.min(1, WORLD_REF_EDGE / Math.max(width, height, 1));

    const pxW = Math.max(1, Math.round(width * k));

    const pxH = Math.max(1, Math.round(height * k));

    useEffect(() => {
        const canvas = canvasRef.current;

        if (!canvas || lost) return;

        const renderer = createWorldAnimRenderer(canvas, {
            rgba: mask.rgba,
            w: mask.w,
            h: mask.h / (1 + Number(mask.format.fx2) + Number(mask.format.calm) + Number(mask.format.weather)),
            fx2: mask.format.fx2,
            calm: mask.format.calm,
            weather: mask.format.weather,
            painted: mask.format.painted,
            tone: mask.format.tone,
            style,
            worldScale: mask.format.worldScale,
        });

        if (!renderer) {
            // no webgl2: the baked image stays (deferred to keep setState out of the effect body)
            queueMicrotask(() => setFailed(true));

            return;
        }

        rendererRef.current = renderer;
        renderer.resize(pxW, pxH);
        renderer.frame(BAKE_TIME);

        return () => {
            rendererRef.current = null;
            renderer.dispose();
        };
    }, [mask, style, pxW, pxH, lost, generation]);

    useEffect(() => {
        if (reduced || failed || !rendererRef.current) return;

        const t0 = performance.now();

        return subscribe((now) => rendererRef.current?.frame(BAKE_TIME + (now - t0) / 1000), { fps: FPS });
    }, [reduced, failed, mask, style, pxW, pxH, lost, generation]);

    if (failed) return null;

    return (
        <canvas
            ref={canvasRef}
            aria-hidden
            data-terrain-world-anim=""
            className={`pointer-events-none absolute inset-0 h-full w-full ${lost ? 'invisible' : ''}`}
        />
    );
}
