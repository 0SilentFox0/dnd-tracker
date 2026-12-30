import { describe, expect, it } from 'vitest';

import { HUD_BLOCKS, HUD_DEFAULT_BLOCKS } from '@/lib/constants/battle/hud';
import { battleHud } from '@/lib/utils/battle/hud-layout';
import {
    HUD_COLS,
    HUD_PADDING_PX,
    HUD_ROWS,
    type HudPlace,
    type Rect,
} from '@/lib/utils/common/hud-layout';
import type { HudBlockId, HudBlocks } from '@/types/battle/interface';

const box = { w: 1000, h: 600 };

const smallLog = (extra: Partial<HudPlace>): HudBlocks => ({
    log: { z: 'ri', w: 5, h: 3, ...extra },
});

const logOf = (blocks: HudBlocks) =>
    battleHud.resolveHud(blocks, 'dm', box)!.placed.log!;

/** mulberry32 */
function seeded(seed: number) {
    let a = seed;

    return () => {
        a = (a + 0x6d2b79f5) | 0;

        let t = Math.imul(a ^ (a >>> 15), 1 | a);

        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;

        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

describe('resolveHud with spacing and style', () => {
    it('multiplies the px minimum by the scale', () => {
        expect(logOf(smallLog({})).cells).toMatchObject({ w: 9, h: 5 });
        expect(logOf(smallLog({ s: { scale: 130 } })).cells).toMatchObject({
            w: 12,
            h: 6,
        });
    });

    it('does not fold a block because of its spacing', () => {
        const plain = logOf(smallLog({}));

        const spaced = logOf(smallLog({ m: 40, p: 32 }));

        expect(spaced.cells).toEqual(plain.cells);
        expect(spaced.px.w - 2 * (spaced.pad ?? 0)).toBeGreaterThanOrEqual(
            260
        );
    });

    it('reports the style and the bare blocks', () => {
        const { placed } = battleHud.resolveHud(
            {
                ...HUD_DEFAULT_BLOCKS,
                initiative: {
                    ...HUD_BLOCKS.initiative.default,
                    s: { frame: 'thin' },
                },
            },
            'dm',
            { w: 1920, h: 1080 }
        )!;

        expect(placed.initiative).toMatchObject({
            style: { frame: 'thin' },
            bare: true,
        });
        expect(placed.dock).not.toHaveProperty('style');
        expect(placed.dock).not.toHaveProperty('pad');
    });

    it('never leaves its cells or overlaps over random layouts', () => {
        const random = seeded(29);

        const pick = <T,>(items: readonly T[]) =>
            items[Math.floor(random() * items.length)];

        const int = (min: number, max: number) =>
            min + Math.floor(random() * (max - min + 1));

        const sizes = [
            { w: 1024, h: 640 },
            { w: 1366, h: 768 },
            { w: 1920, h: 1080 },
            { w: 2560, h: 1440 },
        ];

        const hits = (a: Rect, b: Rect) =>
            a.x < b.x + b.w - 1e-6 &&
            b.x < a.x + a.w - 1e-6 &&
            a.y < b.y + b.h - 1e-6 &&
            b.y < a.y + a.h - 1e-6;

        for (let run = 0; run < 500; run += 1) {
            const blocks: HudBlocks = {};

            for (const id of Object.keys(HUD_BLOCKS) as HudBlockId[]) {
                const { zones, min, max } = HUD_BLOCKS[id];

                if (random() < 0.3) continue;

                blocks[id] = {
                    z: pick(zones),
                    w: int(min.w, max.w),
                    h: int(min.h, max.h),
                    m: [int(0, 40), int(0, 40), int(0, 40), int(0, 40)],
                    p: int(0, 32),
                    s: { scale: pick([85, 115, 130] as const) },
                };
            }

            for (const size of sizes) {
                const hud = battleHud.resolveHud(blocks, 'dm', size);

                if (!hud) continue;

                const cw = (size.w - 2 * HUD_PADDING_PX) / HUD_COLS;

                const ch = (size.h - 2 * HUD_PADDING_PX) / HUD_ROWS;

                const placed = Object.values(hud.placed);

                placed.forEach(({ cells, px }, i) => {
                    expect(px.x).toBeGreaterThanOrEqual(
                        HUD_PADDING_PX + cells.x * cw
                    );
                    expect(px.y).toBeGreaterThanOrEqual(
                        HUD_PADDING_PX + cells.y * ch
                    );
                    expect(px.x + px.w).toBeLessThanOrEqual(
                        HUD_PADDING_PX + (cells.x + cells.w) * cw
                    );
                    expect(px.y + px.h).toBeLessThanOrEqual(
                        HUD_PADDING_PX + (cells.y + cells.h) * ch
                    );

                    for (const other of placed.slice(i + 1))
                        expect(hits(px, other.px)).toBe(false);
                });
            }
        }
    });
});
