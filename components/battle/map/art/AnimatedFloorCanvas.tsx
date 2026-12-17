'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import {
    type AnimatedFloorRenderer,
    createAnimatedFloorRenderer,
    type FloorLayer,
} from './animated-floor-renderer';

import { useCoarsePointer } from '@/lib/hooks/common';
import { bakePixelSize } from '@/lib/utils/battle/map-art/bake-size';
import type { MapDims } from '@/lib/utils/battle/map-art/scene';
import type { AnimatedFloorGroup, FloorAnimationMode } from '@/lib/utils/canvas/map-art/animated-cells';
import { drawFloorMask,FLOOR_MASK_PX } from '@/lib/utils/canvas/map-art/animated-mask';
import type { ArtAssets } from '@/lib/utils/canvas/map-art/paint-scene';
import { subscribe } from '@/lib/utils/canvas/ticker';

const STATIC_T = 6;

const MAX_SIDE_PX = 2048;

const FPS = 30;

interface Props {
    map: MapDims;
    groups: AnimatedFloorGroup[];
    assets: ArtAssets;
    mode: Exclude<FloorAnimationMode, 'static'>;
    css: { width: number; height: number };
    onLive(live: boolean): void;
}

export function AnimatedFloorCanvas({ map, groups, assets, mode, css, onLive }: Props) {
    const coarse = useCoarsePointer();

    const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);

    const rendererRef = useRef<AnimatedFloorRenderer | null>(null);

    const t0Ref = useRef<number | null>(null);

    const [generation, setGeneration] = useState(0);

    const mask = useMemo(
        () => bakePixelSize(map, FLOOR_MASK_PX),
        [map]
    );

    const grid = useMemo<[number, number]>(
        () => [mask.width / FLOOR_MASK_PX, mask.height / FLOOR_MASK_PX],
        [mask]
    );

    const side = Math.max(css.width, css.height);

    const dpr = Math.min(typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1, coarse ? 1 : 2);

    const scale = Math.min(dpr, (coarse ? MAX_SIDE_PX / 2 : MAX_SIDE_PX) / side);

    const pxW = Math.max(1, Math.ceil(css.width * scale));

    const pxH = Math.max(1, Math.ceil(css.height * scale));

    const pxSizeRef = useRef({ w: pxW, h: pxH });

    pxSizeRef.current = { w: pxW, h: pxH };

    useEffect(() => () => onLive(false), [onLive]);

    useEffect(() => {
        if (!canvas) return;

        const next = createAnimatedFloorRenderer(canvas);

        if (!next) {
            onLive(false);

            return;
        }

        rendererRef.current = next;

        const lost = (e: Event) => {
            e.preventDefault();
            rendererRef.current = null;
            next.dispose();
            onLive(false);
        };

        const restored = () => setGeneration((g) => g + 1);

        canvas.addEventListener('webglcontextlost', lost);
        canvas.addEventListener('webglcontextrestored', restored);

        return () => {
            canvas.removeEventListener('webglcontextlost', lost);
            canvas.removeEventListener('webglcontextrestored', restored);

            if (rendererRef.current === next) {
                rendererRef.current = null;
                next.dispose();
            }
        };
    }, [canvas, generation, onLive]);

    useEffect(() => {
        const renderer = rendererRef.current;

        if (!renderer) return;

        const layers: FloorLayer[] = [];

        for (const { material, cells, maskUrl } of groups) {
            const animation = material.animation;

            const texture = assets.get(material.texture);

            const emission = animation?.emission
                ? assets.get(animation.emission)
                : undefined;

            const maskCanvas = maskUrl ? assets.get(maskUrl) : drawFloorMask(cells, map);

            if (!animation || !texture || !maskCanvas) continue;

            if (animation.emission && !emission) continue;

            layers.push({
                mask: maskCanvas as TexImageSource,
                texture: texture as TexImageSource,
                emission: emission as TexImageSource | undefined,
                speed: animation.speed,
                pulse: animation.pulse,
            });
        }

        renderer.resize(pxSizeRef.current.w, pxSizeRef.current.h);
        renderer.setLayers(layers);
        renderer.frame(STATIC_T, grid);
        onLive(layers.length === groups.length);
    }, [canvas, generation, groups, assets, map, onLive, grid]);

    useEffect(() => {
        const renderer = rendererRef.current;

        if (!renderer) return;

        renderer.resize(pxW, pxH);
        renderer.frame(STATIC_T, grid);
    }, [canvas, generation, pxW, pxH, grid]);

    useEffect(() => {
        if (mode !== 'live') return;

        const t0 = (t0Ref.current ??= performance.now());

        return subscribe(
            (now) => rendererRef.current?.frame(STATIC_T + (now - t0) / 1000, grid),
            { fps: FPS }
        );
    }, [canvas, generation, mode, grid]);

    return (
        <canvas
            ref={setCanvas}
            aria-hidden
            data-art-floor-fx=""
            className="pointer-events-none absolute left-0 top-0"
            style={{ width: css.width, height: css.height }}
        />
    );
}
