import type { DirtyRect } from '@/lib/utils/terrain/mask/brush';

type Size = { w: number; h: number };

const clampRect = (r: DirtyRect, size: Size): DirtyRect => ({
    x0: Math.max(0, r.x0),
    y0: Math.max(0, r.y0),
    x1: Math.min(size.w, r.x1),
    y1: Math.min(size.h, r.y1),
});

/**
 * Scissors for the two separable blur passes after mask pixels in `dirty` changed.
 * `mid` covers every downsampled row/column the vertical pass can read; `out` every output pixel that can differ.
 */
export function blurScissors(
    dirty: DirtyRect,
    maskSize: Size,
    midSize: Size,
    plan: { down: number; radius: number },
): { mid: DirtyRect; out: DirtyRect } {
    const { down, radius } = plan;

    const reach = radius * down + 2 * down;

    const mx = radius + 3;

    const my = 2 * radius + 3;

    return {
        mid: clampRect(
            {
                x0: Math.floor(dirty.x0 / down) - mx,
                y0: Math.floor(dirty.y0 / down) - my,
                x1: Math.ceil(dirty.x1 / down) + mx,
                y1: Math.ceil(dirty.y1 / down) + my,
            },
            midSize,
        ),
        out: clampRect(
            { x0: dirty.x0 - reach, y0: dirty.y0 - reach, x1: dirty.x1 + reach, y1: dirty.y1 + reach },
            maskSize,
        ),
    };
}
