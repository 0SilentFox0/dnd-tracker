import type { Rect } from './rect';
import type { HudSize } from './types';

/** % of the screen no rectangle covers; overlaps count once, what is outside does not */
export function openShareOf(rects: readonly Rect[], box: HudSize): number {
    const inside = rects.flatMap((r) => {
        const left = Math.max(0, r.x);

        const top = Math.max(0, r.y);

        const right = Math.min(box.w, r.x + r.w);

        const bottom = Math.min(box.h, r.y + r.h);

        return right > left && bottom > top
            ? [{ left, top, right, bottom }]
            : [];
    });

    const xs = [...new Set(inside.flatMap((r) => [r.left, r.right]))].sort(
        (a, b) => a - b
    );

    let covered = 0;

    // strip by strip: within one, only the vertical spans have to be merged
    for (let i = 1; i < xs.length; i += 1) {
        const spans = inside
            .filter((r) => r.left <= xs[i - 1] && r.right >= xs[i])
            .sort((a, b) => a.top - b.top);

        let end = 0;

        let height = 0;

        for (const { top, bottom } of spans) {
            height += Math.max(0, bottom - Math.max(top, end));
            end = Math.max(end, bottom);
        }

        covered += height * (xs[i] - xs[i - 1]);
    }

    const area = box.w * box.h;

    return area > 0 ? Math.round(100 - (covered * 100) / area) : 100;
}
