'use client';

import { useEffect, useRef, useState } from 'react';

import {
    type AnimatedFloorRenderer,
    createAnimatedFloorRenderer,
} from '@/components/battle/map/art/animated-floor-renderer';
import { getMaterial } from '@/lib/constants/terrain';
import { useReducedMotion } from '@/lib/hooks/common';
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

    const canvasRef = useRef<HTMLCanvasElement | null>(null);

    const rendererRef = useRef<AnimatedFloorRenderer | null>(null);

    const [failed, setFailed] = useState(false);

    const k = Math.min(1, MAX_PX / Math.max(width, height, 1));

    const pxW = Math.max(1, Math.round(width * k));

    const pxH = Math.max(1, Math.round(height * k));

    const grid: [number, number] = [TILES_ACROSS, (TILES_ACROSS * height) / Math.max(width, 1)];

    const speed = water.anim?.speed ?? 0.02;

    useEffect(() => {
        const canvas = canvasRef.current;

        if (!images || !canvas) return;

        const renderer = createAnimatedFloorRenderer(canvas);

        if (!renderer) {
            // one-shot capability probe: no webgl2 means the static image stays
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setFailed(true);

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
        // grid is derived from width/height
    }, [images, pxW, pxH, speed]); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        if (!images || reduced || failed || !rendererRef.current) return;

        const t0 = performance.now();

        return subscribe((now) => rendererRef.current?.frame(STATIC_T + (now - t0) / 1000, grid), { fps: FPS });
    }, [images, reduced, failed]); // eslint-disable-line react-hooks/exhaustive-deps

    if (!animUrl || failed) return null;

    return (
        <canvas
            ref={canvasRef}
            aria-hidden
            data-terrain-water=""
            className="pointer-events-none absolute inset-0 h-full w-full"
        />
    );
}
