'use client';

import { useCallback } from 'react';

import { AmbientCanvas } from '@/components/terrain/shared/AmbientCanvas';
import {
    BAKE_TIME,
    WORLD_REF_EDGE,
} from '@/lib/constants/terrain/world-channels';
import type { WorldAnimMask } from '@/lib/hooks/terrain';
import { createWorldAnimRenderer } from '@/lib/utils/canvas/terrain/world/anim-renderer';

interface Props {
    mask: WorldAnimMask;
    style: 'color' | 'ink';
    width: number;
    height: number;
}

export function WorldAnimLayer({ mask, style, width, height }: Props) {
    const create = useCallback(
        (canvas: HTMLCanvasElement) =>
            createWorldAnimRenderer(canvas, {
                rgba: mask.rgba,
                w: mask.w,
                h:
                    mask.h /
                    (1 +
                        Number(mask.format.fx2) +
                        Number(mask.format.calm) +
                        Number(mask.format.weather)),
                fx2: mask.format.fx2,
                calm: mask.format.calm,
                weather: mask.format.weather,
                painted: mask.format.painted,
                tone: mask.format.tone,
                style,
                worldScale: mask.format.worldScale,
            }),
        [mask, style]
    );

    return (
        <AmbientCanvas
            create={create}
            size={{ width, height, maxEdge: WORLD_REF_EDGE }}
            still={BAKE_TIME}
            marker="data-terrain-world-anim"
        />
    );
}
