'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import { genericColorsOf } from './generic-colors';
import { drawMasks, MASK_PX_PER_CELL, maskPixelSize } from './mask-texture';
import { createHazardRenderer, type HazardRenderer } from './renderer';

import { useFxEnabled } from '@/lib/hooks/battle';
import { useCoarsePointer, usePageHidden } from '@/lib/hooks/common';
import {
    gridOf,
    hazardMaskCells,
    visibleHazardMask,
} from '@/lib/utils/battle/grid';
import { subscribe } from '@/lib/utils/canvas/ticker';
import type { BattleMapConfig } from '@/types/battle-grid';

const STATIC_T = 8;

const PHONE_SCALE = 0.5;

interface HazardFxCanvasProps {
    map: BattleMapConfig;
    isDM: boolean;
    phone: boolean;
    visibleCells?: ReadonlySet<string> | null;
    onLive(live: boolean): void;
}

function useOnScreen(el: HTMLElement | null): boolean {
    const [visible, setVisible] = useState(true);

    useEffect(() => {
        if (!el || typeof IntersectionObserver === 'undefined') return;

        const observer = new IntersectionObserver((entries) => {
            const last = entries[entries.length - 1];

            if (last) setVisible(last.isIntersecting);
        });

        observer.observe(el);

        return () => observer.disconnect();
    }, [el]);

    return visible;
}

export function HazardFxCanvas({
    map,
    isDM,
    phone,
    visibleCells,
    onLive,
}: HazardFxCanvasProps) {
    const { enabled } = useFxEnabled();

    const coarse = useCoarsePointer();

    const hidden = usePageHidden();

    const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);

    const visible = useOnScreen(canvas);

    const rendererRef = useRef<HazardRenderer | null>(null);

    const t0Ref = useRef<number | null>(null);

    const [generation, setGeneration] = useState(0);

    const mask = useMemo(
        () => visibleHazardMask(hazardMaskCells(map.terrain), visibleCells),
        [map.terrain, visibleCells]
    );

    const hasCells = mask.cells.length > 0;

    const kind = gridOf(map);

    const { cols, rows } = map;

    const dims = useMemo(
        () => maskPixelSize({ cols, rows, kind }),
        [cols, rows, kind]
    );

    useEffect(() => () => onLive(false), [onLive]);

    useEffect(() => {
        if (!canvas || !hasCells) {
            onLive(false);

            return;
        }

        const next = createHazardRenderer(canvas);

        if (!next) {
            onLive(false);

            return;
        }

        rendererRef.current = next;
        onLive(true);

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
    }, [canvas, hasCells, generation, onLive]);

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
            { fps: phone ? 30 : undefined }
        );
    }, [
        canvas,
        generation,
        enabled,
        hidden,
        visible,
        isDM,
        dims,
        phone,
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
