'use client';

import { useEffect, useRef, useState } from 'react';

import { SETTLEMENT_TEXTURE_FILES, SETTLEMENT_TEXTURES } from '@/lib/constants/terrain/settlement';
import { BAKE_TIME } from '@/lib/constants/terrain/world-channels';
import { useAmbientMotion, useWebglContext } from '@/lib/hooks/common';
import type { WorldAnimMask } from '@/lib/hooks/terrain';
import { createSettlementAnimRenderer } from '@/lib/utils/canvas/terrain/settlement/anim-renderer';
import { subscribe } from '@/lib/utils/canvas/ticker';

const FPS = 24;

const MAX_EDGE = 2048;

interface Props {
    mask: WorldAnimMask;
    width: number;
    height: number;
}

function loadSea(): Promise<HTMLImageElement | undefined> {
    return new Promise((resolve) => {
        const img = new Image();

        img.onload = () => resolve(img);
        img.onerror = () => resolve(undefined);
        img.src = SETTLEMENT_TEXTURE_FILES[SETTLEMENT_TEXTURES.sea];
    });
}

export function SettlementAnimLayer({ mask, width, height }: Props) {
    const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);

    const { lost, generation } = useWebglContext(canvas);

    const moving = useAmbientMotion(canvas);

    const rendererRef = useRef<ReturnType<typeof createSettlementAnimRenderer>>(null);

    const [failed, setFailed] = useState(false);

    const k = Math.min(1, MAX_EDGE / Math.max(width, height, 1));

    const pxW = Math.max(1, Math.round(width * k));

    const pxH = Math.max(1, Math.round(height * k));

    useEffect(() => {
        if (!canvas || lost) return;

        const long = mask.format.settlementLong || 1400;

        const su = mask.w >= mask.h ? { w: long, h: (long * mask.h) / mask.w } : { w: (long * mask.w) / mask.h, h: long };

        const renderer = createSettlementAnimRenderer(canvas, { rgba: mask.rgba, w: mask.w, h: mask.h, style: mask.format.style, su });

        if (!renderer) {
            // no webgl2: the baked image stays (deferred to keep setState out of the effect body)
            queueMicrotask(() => setFailed(true));

            return;
        }

        let cancelled = false;

        rendererRef.current = renderer;
        renderer.resize(pxW, pxH);
        renderer.frame(BAKE_TIME);

        loadSea().then((sea) => {
            if (cancelled || !sea) return;

            renderer.setSea(sea);
            renderer.frame(BAKE_TIME);
        });

        return () => {
            cancelled = true;
            rendererRef.current = null;
            renderer.dispose();
        };
    }, [canvas, mask, pxW, pxH, lost, generation]);

    useEffect(() => {
        if (!moving || failed || !rendererRef.current) return;

        const t0 = performance.now();

        return subscribe((now) => rendererRef.current?.frame(BAKE_TIME + (now - t0) / 1000), { fps: FPS });
    }, [canvas, moving, failed, mask, pxW, pxH, lost, generation]);

    if (failed) return null;

    return <canvas ref={setCanvas} aria-hidden data-terrain-settlement-anim="" className={`pointer-events-none absolute inset-0 h-full w-full ${lost ? 'invisible' : ''}`} />;
}
