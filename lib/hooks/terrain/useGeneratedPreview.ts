import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';

import { renderTerrainPreview } from '@/lib/utils/canvas/terrain/preview';
import { whenIdle } from '@/lib/utils/common/idle';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainGenerator, TerrainScene, TerrainStyle } from '@/types/terrain';

interface Args<P> {
    open: boolean;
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

/** Draws a small copy of the map the dialog would generate; a newer request drops the running one. */
export function useGeneratedPreview<P>({ open, generate, request, size, preview }: Args<P>) {
    const north = useTranslations('terrain.location')('compassNorth');

    const [rendering, setRendering] = useState(true);

    const canvasRef = useRef<HTMLCanvasElement>(null);

    const { seed, style, params, param } = request;

    useEffect(() => {
        if (!open) return;

        let cancelled = false;

        const cancelIdle = whenIdle(async () => {
            setRendering(true);

            const k = Math.min(1, preview.edge / Math.max(size.w, size.h));

            const result = await generate({
                seed,
                style,
                size: { w: Math.max(1, Math.round(size.w * k)), h: Math.max(1, Math.round(size.h * k)) },
                ...(params && { extra: params.extra(param) }),
            });

            if (cancelled) return;

            const image = await renderTerrainPreview(
                result.scene,
                result.masks,
                preview.fallback,
                () => cancelled,
                { north }
            );

            if (cancelled) return;

            setRendering(false);

            const canvas = canvasRef.current;

            const ctx = canvas?.getContext('2d');

            if (!canvas || !ctx) return;

            canvas.width = image.width;
            canvas.height = image.height;
            ctx.putImageData(image, 0, 0);
        });

        return () => {
            cancelled = true;
            cancelIdle();
        };
    }, [open, generate, seed, style, params, param, preview, size.w, size.h, north]);

    return { canvasRef, rendering };
}
