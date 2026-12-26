import { describe, expect, it } from 'vitest';

import { HUD_DEFAULT_BLOCKS, HUD_PRESETS } from '@/lib/constants/battle/hud';
import { checkSpot } from '@/lib/utils/battle/hud-check-spot';
import { type Rect, resolveHud } from '@/lib/utils/battle/hud-layout';

const hits = (a: Rect, b: Rect) =>
    a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe('checkSpot', () => {
    const boxes = [
        { w: 1440, h: 800 },
        { w: 1024, h: 700 },
    ];

    const layouts = [HUD_DEFAULT_BLOCKS, ...Object.values(HUD_PRESETS)];

    it('covers no placed block and stays on screen', () => {
        for (const box of boxes)
            for (const blocks of layouts)
                for (const viewer of ['dm', 'player'] as const) {
                    const hud = resolveHud(blocks, viewer, box);

                    const rects = Object.values(hud?.placed ?? {}).map(
                        (p) => p.px
                    );

                    const spot = checkSpot(
                        hud?.placed.dock?.px as Rect,
                        rects,
                        box
                    );

                    expect(rects.filter((r) => hits(spot, r))).toEqual([]);
                    expect(spot.x).toBeGreaterThanOrEqual(0);
                    expect(spot.y).toBeGreaterThanOrEqual(0);
                    expect(spot.x + spot.w).toBeLessThanOrEqual(box.w);
                    expect(spot.y + spot.h).toBeLessThanOrEqual(box.h);
                }
    });
});
