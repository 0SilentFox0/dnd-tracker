import { clamp } from '@/lib/utils/common/clamp';

const GLYPH_RATIO = 0.5;

export function fitLabelSize(
    text: string,
    { maxPx, minPx, boxPx }: { maxPx: number; minPx: number; boxPx: number }
): number {
    const chars = Math.max(1, [...text].length);

    const fit = boxPx / (chars * GLYPH_RATIO);

    return Math.round(clamp(fit, minPx, maxPx) * 10) / 10;
}

export const SLOT_COLUMN_MAX_LEVELS = 5;

export function slotColumnCount(levels: number): 1 | 2 {
    return levels > SLOT_COLUMN_MAX_LEVELS ? 2 : 1;
}
