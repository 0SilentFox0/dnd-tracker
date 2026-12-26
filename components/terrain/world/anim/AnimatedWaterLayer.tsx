'use client';

import { useCallback } from 'react';

import { createAnimatedFloorRenderer } from '@/components/battle/map/art/animated-floor-renderer';
import { AmbientCanvas } from '@/components/terrain/shared/AmbientCanvas';
import { getMaterial } from '@/lib/constants/terrain';
import { useAnimMask, type WorldAnimMask } from '@/lib/hooks/terrain';

const STATIC_T = 6;

const MAX_PX = 1024;

const TILES_ACROSS = 8;

interface Props {
    mask: WorldAnimMask;
    width: number;
    height: number;
}

export function AnimatedWaterLayer({ mask, width, height }: Props) {
    const water = getMaterial('ocean');

    const images = useAnimMask(mask, water.look.color.texture);

    const tilesDown = (TILES_ACROSS * height) / Math.max(width, 1);

    const speed = water.anim?.speed ?? 0.02;

    const create = useCallback(
        (canvas: HTMLCanvasElement) => {
            const renderer = createAnimatedFloorRenderer(canvas);

            if (!renderer || !images) return null;

            const grid: [number, number] = [TILES_ACROSS, tilesDown];

            return {
                resize: (w: number, h: number) => {
                    renderer.resize(w, h);
                    renderer.setLayers([
                        {
                            mask: images.mask,
                            texture: images.texture,
                            speed,
                            pulse: 0,
                        },
                    ]);
                },
                frame: (time: number) => renderer.frame(time, grid),
                dispose: () => renderer.dispose(),
            };
        },
        [images, speed, tilesDown]
    );

    return (
        <AmbientCanvas
            create={images ? create : null}
            size={{ width, height, maxEdge: MAX_PX }}
            still={STATIC_T}
            marker="data-terrain-water"
        />
    );
}
