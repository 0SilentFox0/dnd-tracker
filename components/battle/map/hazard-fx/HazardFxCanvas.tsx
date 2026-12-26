'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import { genericColorsOf } from './generic-colors';
import { drawMasks, MASK_PX_PER_CELL, maskPixelSize } from './mask-texture';
import { createHazardRenderer, type HazardRenderer } from './renderer';

import { useFxEnabled } from '@/lib/hooks/battle';
import {
    useCoarsePointer,
    useOnScreen,
    usePageHidden,
    useWebglContext,
} from '@/lib/hooks/common';
import { gridOf, hazardMaskCells } from '@/lib/utils/battle/grid';
import { subscribe } from '@/lib/utils/canvas/ticker';
import type { BattleMapConfig } from '@/types/battle/grid';

const STATIC_T = 8;

// the pace of the other ambient canvases: seven layers of noise over the whole map are not free
const FPS = 30;

const PHONE_SCALE = 0.5;

interface HazardFxCanvasProps {
    map: BattleMapConfig;
    isDM: boolean;
    phone: boolean;
    onLive(live: boolean): void;
}

export function HazardFxCanvas({
    map,
    isDM,
    phone,
    onLive,
}: HazardFxCanvasProps) {
    const { enabled } = useFxEnabled();

    const coarse = useCoarsePointer();

    const hidden = usePageHidden();

    const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);

    const visible = useOnScreen(canvas);

    const rendererRef = useRef<HazardRenderer | null>(null);

    const t0Ref = useRef<number | null>(null);

    const { lost, generation } = useWebglContext(canvas);

    const mask = hazardMaskCells(map.terrain);

    const hasCells = mask.cells.length > 0;

    const kind = gridOf(map);

    const { cols, rows } = map;

    const dims = useMemo(
        () => maskPixelSize({ cols, rows, kind }),
        [cols, rows, kind]
    );

    useEffect(() => () => onLive(false), [onLive]);

    useEffect(() => {
        const next =
            canvas && hasCells && !lost ? createHazardRenderer(canvas) : null;

        if (!next) {
            onLive(false);

            return;
        }

        rendererRef.current = next;
        onLive(true);

        return () => {
            rendererRef.current = null;
            next.dispose();
        };
    }, [canvas, hasCells, lost, generation, onLive]);

    const dpr = Math.min(
        typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1,
        coarse ? 1.5 : 2
    );

    const scale = dpr * (phone ? PHONE_SCALE : 1);

    const pxW = Math.ceil(dims.width * scale);

    const pxH = Math.ceil(dims.height * scale);

    useEffect(() => {
        const renderer = rendererRef.current;

        if (!renderer) return;

        renderer.resize(pxW, pxH);
        renderer.setMasks(
            drawMasks(mask.cells, { cols, rows, kind }),
            genericColorsOf(mask.genericTypes)
        );
    }, [canvas, generation, mask, cols, rows, kind, pxW, pxH]);

    useEffect(() => {
        const renderer = rendererRef.current;

        if (!renderer) return;

        const grid: [number, number] = [
            dims.width / MASK_PX_PER_CELL,
            dims.height / MASK_PX_PER_CELL,
        ];

        const opts = { dm: isDM, grid };

        if (!enabled) {
            renderer.frame(STATIC_T, opts);

            return;
        }

        if (hidden || !visible) return;

        const t0 = (t0Ref.current ??= performance.now());

        return subscribe(
            (now) =>
                rendererRef.current?.frame(STATIC_T + (now - t0) / 1000, opts),
            { fps: FPS }
        );
    }, [
        canvas,
        generation,
        enabled,
        hidden,
        visible,
        isDM,
        dims,
        mask,
        pxW,
        pxH,
    ]);

    if (!hasCells) return null;

    return (
        <canvas
            ref={setCanvas}
            aria-hidden
            data-hazard-fx=""
            className="pointer-events-none absolute inset-0 h-full w-full"
        />
    );
}
