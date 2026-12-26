import type { Rect } from '@/lib/utils/battle/hud-layout';
import { clamp } from '@/lib/utils/common/clamp';

const GAP = 4;

const WIDTH = 360;

const HEIGHT = 56;

const MIN_WIDTH = 200;

const hits = (a: Rect, b: Rect) =>
    a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** A place for the folded check bar that covers no block: above the turn block, else beside it, else anywhere from the bottom up */
export function checkSpot(
    dock: Rect,
    blockers: readonly Rect[],
    box: { w: number; h: number }
): Rect {
    const w = clamp(dock.w, MIN_WIDTH, WIDTH);

    const right = dock.x + dock.w;

    const bottom = dock.y + dock.h;

    const inBox = (x: number) => clamp(x, 0, box.w - w);

    const above = { x: inBox(right - w), y: dock.y - HEIGHT - GAP, w, h: HEIGHT };

    const fits = (spot: Rect) =>
        spot.x >= 0 &&
        spot.y >= 0 &&
        spot.x + spot.w <= box.w &&
        spot.y + spot.h <= box.h &&
        !blockers.some((b) => hits(spot, b));

    const beside = [
        above,
        { x: dock.x - w - GAP, y: bottom - HEIGHT, w, h: HEIGHT },
        { x: right + GAP, y: bottom - HEIGHT, w, h: HEIGHT },
    ].find(fits);

    if (beside) return beside;

    for (let y = box.h - HEIGHT; y >= 0; y -= GAP * 4)
        for (let x = box.w - w; x >= 0; x -= GAP * 4) {
            const spot = { x, y, w, h: HEIGHT };

            if (fits(spot)) return spot;
        }

    return above;
}
