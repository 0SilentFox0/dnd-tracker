import { describe, expect, it } from 'vitest';

import {
    HUD_BLOCKS,
    HUD_DEFAULT_BLOCKS,
    HUD_PRESETS,
} from '@/lib/constants/battle/hud';
import {
    overlapsOf,
    type ResolvedHud,
    resolveHud,
} from '@/lib/utils/battle/hud-layout';
import { mulberry32, pick, randInt } from '@/lib/utils/common/rng';
import type {
    HudBlockId,
    HudBlocks,
    HudViewer,
} from '@/types/battle/interface';

const VIEWERS: HudViewer[] = ['dm', 'player'];

const ids = Object.keys(HUD_BLOCKS) as HudBlockId[];

const pxOverlaps = (hud: ResolvedHud) => {
    const rects = Object.values(hud.placed);

    let found = 0;

    rects.forEach((a, i) =>
        rects.slice(i + 1).forEach((b) => {
            if (
                a.px.x < b.px.x + b.px.w &&
                b.px.x < a.px.x + a.px.w &&
                a.px.y < b.px.y + b.px.h &&
                b.px.y < a.px.y + a.px.h
            )
                found += 1;
        })
    );

    return found;
};

describe('defaults and presets', () => {
    it.each([
        ['default', HUD_DEFAULT_BLOCKS],
        ['moreMap', HUD_PRESETS.moreMap],
        ['video', HUD_PRESETS.video],
    ])('%s has no overlaps and stays within block limits', (_, blocks) => {
        expect(overlapsOf(blocks)).toEqual([]);

        for (const id of ids) {
            const place = blocks[id];

            if (!place) continue;

            const { min, max, zones } = HUD_BLOCKS[id];

            expect(zones).toContain(place.z);
            expect(place.w).toBeGreaterThanOrEqual(min.w);
            expect(place.w).toBeLessThanOrEqual(max.w);
            expect(place.h).toBeGreaterThanOrEqual(min.h);
            expect(place.h).toBeLessThanOrEqual(max.h);
        }
    });

    it('shows the map share of the spec at 1920x960', () => {
        const share = (blocks: HudBlocks) =>
            VIEWERS.map(
                (v) => resolveHud(blocks, v, { w: 1920, h: 960 })?.openShare
            );

        expect(share(HUD_DEFAULT_BLOCKS)).toEqual([59, 73]);
        expect(share(HUD_PRESETS.moreMap)).toEqual([80, 88]);
        expect(share(HUD_PRESETS.video)).toEqual([54, 61]);
    });

    it('folds nothing at 1366x640', () => {
        for (const viewer of VIEWERS)
            expect(
                resolveHud(HUD_DEFAULT_BLOCKS, viewer, { w: 1366, h: 640 })
                    ?.folded
            ).toEqual([]);
    });

    it('folds only the map zoom at 1024x700', () => {
        expect(
            resolveHud(HUD_DEFAULT_BLOCKS, 'dm', { w: 1024, h: 700 })?.folded
        ).toEqual(['tools']);
    });

    it('keeps blocks inside their pixel minimums', () => {
        const hud = resolveHud(HUD_DEFAULT_BLOCKS, 'dm', { w: 1366, h: 640 });

        expect(hud?.placed.dock?.px.w).toBeGreaterThanOrEqual(306);
        expect(hud?.placed.dm?.px.w).toBeGreaterThanOrEqual(320);
        expect(hud?.placed.palette?.px.h).toBeGreaterThanOrEqual(330);
    });
});

describe('required blocks', () => {
    const windows = [
        { w: 1024, h: 500 },
        { w: 1024, h: 700 },
        { w: 1280, h: 640 },
        { w: 1920, h: 960 },
        { w: 2560, h: 1340 },
    ];

    it('always find a place', () => {
        const required = ['dock', 'topbar', 'menu'] as const;

        const places = (id: HudBlockId) =>
            HUD_BLOCKS[id].zones.flatMap((z) =>
                [HUD_BLOCKS[id].min, HUD_BLOCKS[id].max].map((s) => ({
                    z,
                    ...s,
                }))
            );

        const failed: string[] = [];

        for (const dock of places('dock'))
            for (const topbar of places('topbar'))
                for (const menu of places('menu'))
                    for (const box of windows) {
                        const hud = resolveHud(
                            { dock, topbar, menu },
                            'dm',
                            box
                        );

                        if (!hud || required.some((id) => !hud.placed[id]))
                            failed.push(
                                JSON.stringify({ dock, topbar, menu, box })
                            );
                    }

        expect(failed).toEqual([]);
    });

    it('returns null when even they do not fit', () => {
        expect(
            resolveHud(HUD_DEFAULT_BLOCKS, 'dm', { w: 200, h: 100 })
        ).toBeNull();
    });
});

it('never overlaps on random layouts', () => {
    const rng = mulberry32(5);

    const between = (a: number, b: number) => a + randInt(rng, b - a + 1);

    for (let i = 0; i < 500; i += 1) {
        const blocks: HudBlocks = {};

        for (const id of ids) {
            const { zones, min, max, required } = HUD_BLOCKS[id];

            blocks[id] =
                !required && rng() < 0.2
                    ? null
                    : {
                          z: pick(rng, zones),
                          w: between(min.w, max.w),
                          h: between(min.h, max.h),
                      };
        }

        for (const box of [
            { w: 1024, h: 700 },
            { w: 1366, h: 640 },
            { w: 1920, h: 960 },
            { w: 2560, h: 1340 },
        ])
            for (const viewer of VIEWERS) {
                const hud = resolveHud(blocks, viewer, box);

                expect(hud && pxOverlaps(hud)).toBe(0);
            }
    }
});
