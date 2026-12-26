import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';

import { releaseTerrainPreview, renderTerrainPreview } from '@/lib/utils/canvas/terrain/preview/preview';
import { whenIdle } from '@/lib/utils/common/async/idle';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { GenerateRequest, TerrainGenerator, TerrainScene, TerrainStyle } from '@/types/maps/terrain';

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
        /** Gets the renderer ready beside the first map. */
        warm?(style: TerrainStyle, cancelled: () => boolean): void;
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

    const canvasRef = useRef<HTMLCanvasElement>(null);

    /** The request whose picture is on the canvas. */
    const [shown, setShown] = useState('');

    const [failed, setFailed] = useState('');

    useEffect(() => releaseTerrainPreview, []);

    const { seed, style, params, param } = request;

    const req = useMemo((): GenerateRequest => {
        const k = Math.min(1, preview.edge / Math.max(size.w, size.h));

        return {
            seed,
            style,
            size: { w: Math.max(1, Math.round(size.w * k)), h: Math.max(1, Math.round(size.h * k)) },
            ...(params && { extra: params.extra(param) }),
        };
    }, [seed, style, params, param, preview.edge, size.w, size.h]);

    const key = JSON.stringify([req, north]);

    const drawn = shown === key;

    useEffect(() => {
        if (!open || paused || drawn) return;

        const job = new AbortController();

        const { signal } = job;

        const draw = async () => {
            setFailed('');

            try {
                const { scene, masks } = await generate(req, signal);

                if (signal.aborted) return;

                const image = await renderTerrainPreview(scene, masks, preview.fallback, () => signal.aborted, { north });

                if (signal.aborted) return;

                show(canvasRef.current, image);
                setShown(key);
            } catch (error) {
                if (signal.aborted) return;

                console.error('[terrain] preview failed', error);
                setFailed(key);
            }
        };

        const cancelIdle = whenIdle(() => void draw());

        return () => {
            job.abort();
            cancelIdle();
        };
    }, [open, paused, drawn, generate, req, key, preview, north]);

    const { warm } = preview;

    // after the effect above, so the map is asked for first
    useEffect(() => {
        if (!open || !warm) return;

        let gone = false;

        const cancelIdle = whenIdle(() => warm(style, () => gone));

        return () => {
            gone = true;
            cancelIdle();
        };
    }, [open, warm, style]);

    return { canvasRef, rendering: !drawn && failed !== key };
}
