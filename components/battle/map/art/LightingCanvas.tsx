'use client';

import { useEffect, useMemo, useRef } from 'react';

import { useFogQuality } from '@/lib/hooks/common';
import { UNIT, unitOf } from '@/lib/utils/battle/grid';
import { edgeSegment } from '@/lib/utils/battle/grid/edge-keys';
import { wallsOf } from '@/lib/utils/battle/grid/edges';
import { lightsOf } from '@/lib/utils/battle/look/lights';
import { visibilityPolygon } from '@/lib/utils/battle/vision/polygon';
import {
    type LitLight,
    paintLighting,
} from '@/lib/utils/canvas/map-light/paint-lighting';
import { subscribe } from '@/lib/utils/canvas/ticker';
import type { BattleMapConfig } from '@/types/battle-grid';

const MAX_SIDE_PX = 2048;

const FPS = 20;

interface Props {
    map: BattleMapConfig;
    css: { width: number; height: number };
}

export function LightingCanvas({ map, css }: Props) {
    const quality = useFogQuality();

    const ref = useRef<HTMLCanvasElement>(null);

    const lights = lightsOf(map);

    const walls = wallsOf(map);

    const level = map.ambientLight ?? 'bright';

    const lit = useMemo<LitLight[]>(() => {
        const segments = [...walls].map((key) => {
            const [a, b] = edgeSegment('square', key);

            return { a, b };
        });

        return lights.map((light) => ({
            light,
            polygon: visibilityPolygon(
                { x: unitOf(light.x + 0.5), y: unitOf(light.y + 0.5) },
                segments,
                unitOf(light.radius)
            ),
        }));
    }, [lights, walls]);

    const flickers = lit.some((l) => l.light.flicker > 0) && quality === 'live';

    const scale = Math.min(
        typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1,
        MAX_SIDE_PX / Math.max(css.width, css.height)
    );

    const pxW = Math.max(1, Math.ceil(css.width * scale));

    const pxH = Math.max(1, Math.ceil(css.height * scale));

    useEffect(() => {
        const canvas = ref.current;

        const ctx = canvas?.getContext('2d');

        if (!canvas || !ctx) return;

        const k = pxW / unitOf(map.cols);

        const draw = (phase: number) =>
            paintLighting({
                ctx,
                width: pxW,
                height: pxH,
                k,
                unitsPerCell: UNIT,
                level,
                lit,
                phase,
            });

        draw(0);

        if (!flickers) return;

        return subscribe(
            (now) => draw(Math.sin(now / 130) * Math.sin(now / 370 + 1)),
            { fps: FPS }
        );
    }, [lit, level, flickers, pxW, pxH, map.cols]);

    if (level === 'bright') return null;

    return (
        <canvas
            ref={ref}
            aria-hidden
            data-map-lighting=""
            width={pxW}
            height={pxH}
            className="pointer-events-none absolute top-0 left-0"
            style={{ width: css.width, height: css.height }}
        />
    );
}
