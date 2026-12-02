import { clamp } from '@/lib/utils/common/clamp';

export const FOG_FADE_MS = 400;

export interface FogPainter {
    // Return false to unsubscribe from the ticker.
    paint: (now: number) => boolean | void;
    animate: boolean;
}

export function fogDprScale(maxDpr: number) {
    return Math.min(
        (typeof window === 'undefined' ? 1 : window.devicePixelRatio) || 1,
        maxDpr
    );
}

export function resizeCanvas(
    canvas: HTMLCanvasElement,
    width: number,
    height: number
) {
    if (canvas.width !== width) canvas.width = width;

    if (canvas.height !== height) canvas.height = height;
}

export function fadeProgress(now: number, start: number, fadeMs: number) {
    return clamp((now - start) / fadeMs, 0, 1);
}
