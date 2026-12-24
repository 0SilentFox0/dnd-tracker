'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import {
    type AnimatedFloorRenderer,
    createAnimatedFloorRenderer,
} from '@/components/battle/map/art/animated-floor-renderer';
import { getMaterial } from '@/lib/constants/terrain';
import { useReducedMotion, useWebglContext } from '@/lib/hooks/common';
import { useAnimMask } from '@/lib/hooks/terrain';
import { subscribe } from '@/lib/utils/canvas/ticker';

const STATIC_T = 6;

const FPS = 24;

const MAX_PX = 1024;

const TILES_ACROSS = 8;

interface Props {
    animUrl: string | null | undefined;
    width: number;
    height: number;
}

export function AnimatedWaterLayer({ animUrl, width, height }: Props) {
    const water = getMaterial('ocean');

    const images = useAnimMask(animUrl, water.look.color.texture);

    const reduced = useReducedMotion();

    const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);

    const { lost, generation } = useWebglContext(canvas);

    const rendererRef = useRef<AnimatedFloorRenderer | null>(null);

    const [failed, setFailed] = useState(false);

    const k = Math.min(1, MAX_PX / Math.max(width, height, 1));

    const pxW = Math.max(1, Math.round(width * k));

    const pxH = Math.max(1, Math.round(height * k));

    const tilesDown = (TILES_ACROSS * height) / Math.max(width, 1);

    const grid = useMemo<[number, number]>(() => [TILES_ACROSS, tilesDown], [tilesDown]);

    const speed = water.anim?.speed ?? 0.02;

    useEffect(() => {
        if (!images || !canvas || lost) return;

        const renderer = createAnimatedFloorRenderer(canvas);

        if (!renderer) {
            // no webgl2: the static image stays (deferred to keep setState out of the effect body)
            queueMicrotask(() => setFailed(true));

            return;
        }

        rendererRef.current = renderer;
        renderer.resize(pxW, pxH);
        renderer.setLayers([{ mask: images.mask, texture: images.texture, speed, pulse: 0 }]);
        renderer.frame(STATIC_T, grid);

        return () => {
            rendererRef.current = null;
            renderer.dispose();
        };
    }, [canvas, images, pxW, pxH, speed, grid, lost, generation]);

    useEffect(() => {
        if (!images || reduced || failed || !rendererRef.current) return;

        const t0 = performance.now();

        return subscribe((now) => rendererRef.current?.frame(STATIC_T + (now - t0) / 1000, grid), { fps: FPS });
    }, [canvas, images, reduced, failed, grid, lost, generation]);

    if (!animUrl || failed) return null;

    return (
        <canvas
            ref={setCanvas}
            aria-hidden
            data-terrain-water=""
            className={`pointer-events-none absolute inset-0 h-full w-full ${lost ? 'invisible' : ''}`}
        />
    );
}
