'use client';

import { useEffect, useRef, useState } from 'react';

import { useAmbientMotion, useWebglContext } from '@/lib/hooks/common';
import { subscribe } from '@/lib/utils/canvas/ticker';

const FPS = 24;

export interface AmbientRenderer {
    resize: (width: number, height: number) => void;
    frame: (time: number) => void;
    dispose: () => void;
}

interface Props {
    /** A new function rebuilds the renderer; null: no webgl2 */
    create: ((canvas: HTMLCanvasElement) => AmbientRenderer | null) | null;
    size: { width: number; height: number; maxEdge: number };
    /** Time of the frame that stands still, and the start of the loop */
    still: number;
    marker: `data-${string}`;
}

/** A shader loop over a baked picture: paused off screen, rebuilt after a lost context, gone without webgl2 */
export function AmbientCanvas({ create, size, still, marker }: Props) {
    const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);

    const { lost, generation } = useWebglContext(canvas);

    const moving = useAmbientMotion(canvas);

    const rendererRef = useRef<AmbientRenderer | null>(null);

    const [failed, setFailed] = useState(false);

    const { width, height, maxEdge } = size;

    const k = Math.min(1, maxEdge / Math.max(width, height, 1));

    const pxW = Math.max(1, Math.round(width * k));

    const pxH = Math.max(1, Math.round(height * k));

    useEffect(() => {
        if (!create || !canvas || lost) return;

        const renderer = create(canvas);

        if (!renderer) {
            // the baked image stays (deferred to keep setState out of the effect body)
            queueMicrotask(() => setFailed(true));

            return;
        }

        rendererRef.current = renderer;
        renderer.resize(pxW, pxH);
        renderer.frame(still);

        return () => {
            rendererRef.current = null;
            renderer.dispose();
        };
    }, [canvas, create, still, pxW, pxH, lost, generation]);

    useEffect(() => {
        if (!moving || failed || !rendererRef.current) return;

        const t0 = performance.now();

        return subscribe(
            (now) => rendererRef.current?.frame(still + (now - t0) / 1000),
            { fps: FPS }
        );
    }, [canvas, create, still, moving, failed, pxW, pxH, lost, generation]);

    if (failed) return null;

    return (
        <canvas
            ref={setCanvas}
            aria-hidden
            {...{ [marker]: '' }}
            className={`pointer-events-none absolute inset-0 h-full w-full ${lost ? 'invisible' : ''}`}
        />
    );
}
