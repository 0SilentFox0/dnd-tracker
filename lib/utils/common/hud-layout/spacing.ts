import type { Rect } from './rect';
import type { HudMargin, HudPlace, HudSize } from './types';

export const HUD_MARGIN_MAX = 40;
export const HUD_PADDING_MAX = 32;

export const marginSides = (m: HudMargin = 0) =>
    typeof m === 'number' ? ([m, m, m, m] as const) : m;

const share = (wanted: number, spare: number) =>
    wanted > 0 ? Math.min(1, Math.max(0, spare) / wanted) : 1;

/** The block inside its cells: margins and padding give way so the content keeps `floor` */
export function fitSpacing(
    box: Rect,
    floor: HudSize,
    { m, p = 0 }: Pick<HudPlace, 'm' | 'p'>
): { px: Rect; pad: number } {
    const [top, right, bottom, left] = marginSides(m);

    const x = share(left + right + 2 * p, box.w - floor.w);

    const y = share(top + bottom + 2 * p, box.h - floor.h);

    return {
        px: {
            x: box.x + left * x,
            y: box.y + top * y,
            w: box.w - (left + right) * x,
            h: box.h - (top + bottom) * y,
        },
        pad: p * Math.min(x, y),
    };
}
