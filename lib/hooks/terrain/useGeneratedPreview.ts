import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';

import { releaseTerrainPreview, renderTerrainPreview } from '@/lib/utils/canvas/terrain/preview';
import { whenIdle } from '@/lib/utils/common/idle';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { GenerateRequest, TerrainGenerator, TerrainScene, TerrainStyle } from '@/types/terrain';

interface Args<P> {
    open: boolean;
    /** The full map is being generated: the preview gives way to it. */
    paused: boolean;
    generate: TerrainGenerator;
    request: {
        seed: number;
        style: TerrainStyle;
        params?: { extra(value: P): Record<string, unknown> };
        param: P;
    };
    size: { w: number; h: number };
    preview: {
        /** Longest side of the preview in pixels. */
        edge: number;
        fallback(scene: TerrainScene, masks: MaskSet): ImageData;
    };
}

function show(canvas: HTMLCanvasElement | null, image: ImageData): void {
    const ctx = canvas?.getContext('2d');

    if (!canvas || !ctx) return;

    canvas.width = image.width;
    canvas.height = image.height;
    ctx.putImageData(image, 0, 0);
}

/** Draws a small copy of the map the dialog would generate; a newer request stops the running one. */
export function useGeneratedPreview<P>({ open, paused, generate, request, size, preview }: Args<P>) {
    const north = useTranslations('terrain.location')('compassNorth');

    const [rendering, setRendering] = useState(true);

    const canvasRef = useRef<HTMLCanvasElement>(null);

    /** The request whose picture is on the canvas. */
    const shown = useRef('');

    useEffect(() => releaseTerrainPreview, []);

    const { seed, style, params, param } = request;

    useEffect(() => {
        if (!open || paused) return;

        const k = Math.min(1, preview.edge / Math.max(size.w, size.h));

        const req: GenerateRequest = {
            seed,
            style,
            size: { w: Math.max(1, Math.round(size.w * k)), h: Math.max(1, Math.round(size.h * k)) },
            ...(params && { extra: params.extra(param) }),
        };

        const key = JSON.stringify([req, north]);

        if (shown.current === key) return;

        const job = new AbortController();

        const { signal } = job;

        const draw = async () => {
            setRendering(true);

            try {
                const { scene, masks } = await generate(req, signal);

                if (signal.aborted) return;

                const image = await renderTerrainPreview(scene, masks, preview.fallback, () => signal.aborted, { north });

                if (signal.aborted) return;

                show(canvasRef.current, image);
                shown.current = key;
            } catch (error) {
                if (signal.aborted) return;

                console.error('[terrain] preview failed', error);
            }

            setRendering(false);
        };

        const cancelIdle = whenIdle(() => void draw());

        return () => {
            job.abort();
            cancelIdle();
        };
    }, [open, paused, generate, seed, style, params, param, preview, size.w, size.h, north]);

    return { canvasRef, rendering };
}
