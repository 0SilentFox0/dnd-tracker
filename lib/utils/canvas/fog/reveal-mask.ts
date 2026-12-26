import {
    type At,
    carve,
    carveCloudCore,
    drawReveal,
} from './reveal-carve';

import type { RevealShape } from '@/types/campaign/world';

const EDGE_FEATHER = 0.15;

const MASK_PAD = 0.2;

export interface MaskPair {
    core: HTMLCanvasElement;
    feathered: HTMLCanvasElement;
}

export interface RevealMask {
    progress: number;
    zoom: number;
    x: number;
    y: number;
    gutter: number;
}

export interface RevealMaskParams {
    masks: MaskPair;
    shapes: RevealShape[];
    fresh: number;
    box: { width: number; height: number };
    crop: { x: number; y: number };
    pixels: { w: number; h: number; sx: number; sy: number };
}

export function createRevealMaskCache(params: RevealMaskParams) {
    const { masks, shapes, fresh, box, crop, pixels } = params;

    const { w, h, sx, sy } = pixels;

    const coreCtx = masks.core.getContext('2d');

    const featherCtx = masks.feathered.getContext('2d');

    const featherSupported = typeof featherCtx?.filter === 'string';

    const padX = Math.ceil(w * MASK_PAD);

    const padY = Math.ceil(h * MASK_PAD);

    let mask: RevealMask | null = null;

    return {
        padX,
        padY,
        available: !!coreCtx && !!featherCtx,
        ensure(
            progress: number,
            z: number,
            o: { x: number; y: number },
            r: number
        ): RevealMask | null {
            if (
                mask &&
                mask.progress === progress &&
                mask.zoom === z &&
                Math.abs((o.x - mask.x) * sx) <= padX &&
                Math.abs((o.y - mask.y) * sy) <= padY
            )
                return mask;

            if (!coreCtx || !featherCtx) return null;

            const blur = Math.min(54, r * EDGE_FEATHER * sx);

            const gutter = featherSupported ? Math.ceil(blur * 3) : 0;

            const maskW = w + 2 * (gutter + padX);

            const maskH = h + 2 * (gutter + padY);

            for (const bitmap of [masks.core, masks.feathered]) {
                if (bitmap.width !== maskW) bitmap.width = maskW;

                if (bitmap.height !== maskH) bitmap.height = maskH;
            }

            const at: At = (x, y) => [
                x * box.width * z + o.x - crop.x,
                y * box.height * z + o.y - crop.y,
            ];

            coreCtx.resetTransform();
            coreCtx.clearRect(0, 0, maskW, maskH);
            coreCtx.setTransform(sx, 0, 0, sy, gutter + padX, gutter + padY);
            drawReveal(
                coreCtx,
                { shapes, fresh, progress, smooth: true, radius: r, at },
                featherSupported ? carveCloudCore : carve
            );

            featherCtx.clearRect(0, 0, maskW, maskH);

            if (featherSupported) featherCtx.filter = `blur(${blur}px)`;

            featherCtx.drawImage(masks.core, 0, 0);

            if (featherSupported) featherCtx.filter = 'none';

            mask = { progress, zoom: z, x: o.x, y: o.y, gutter };

            return mask;
        },
    };
}
