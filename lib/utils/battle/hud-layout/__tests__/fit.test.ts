import { describe, expect, it } from 'vitest';

import { dockForm, heroForm } from '../fit';
import { resolveHud } from '../resolve';

import { HUD_DEFAULT_BLOCKS, HUD_PRESETS } from '@/lib/constants/battle/hud';

const SCREENS = [
    { w: 1024, h: 700 },
    { w: 1366, h: 640 },
    { w: 1440, h: 757 },
    { w: 1920, h: 960 },
    { w: 2560, h: 1300 },
];

/** Natural heights of the turn block by its form, see hud-grid.css */
const DOCK_PX = { full: 148, short: 114, low: 92 };

describe('dockForm', () => {
    it('gives the default slot the full form at 1920x1080', () => {
        for (const viewer of ['dm', 'player'] as const) {
            const px = resolveHud(HUD_DEFAULT_BLOCKS, viewer, {
                w: 1920,
                h: 1080,
            })!.placed.dock!.px;

            expect(dockForm(px)).toEqual({
                compact: false,
                tight: false,
                height: 'full',
            });
        }
    });

    it('keeps the turn block inside its slot on every preset and screen', () => {
        for (const blocks of [
            HUD_DEFAULT_BLOCKS,
            ...Object.values(HUD_PRESETS),
        ])
            for (const screen of SCREENS)
                for (const viewer of ['dm', 'player'] as const) {
                    const px = resolveHud(blocks, viewer, screen)?.placed.dock
                        ?.px;

                    expect(px).toBeDefined();

                    if (px)
                        expect(
                            DOCK_PX[dockForm(px).height]
                        ).toBeLessThanOrEqual(px.h);
                }
    });

    it('drops labels, then the whole plate, as the block narrows', () => {
        expect(dockForm({ w: 700, h: 200 })).toEqual({
            compact: false,
            tight: false,
            height: 'full',
        });
        expect(dockForm({ w: 487, h: 118 })).toMatchObject({
            compact: false,
            tight: true,
            height: 'short',
        });
        expect(dockForm({ w: 320, h: 96 })).toMatchObject({
            compact: true,
            height: 'low',
        });
    });
});

describe('heroForm', () => {
    it('scales the medallion by the height of the block', () => {
        expect(heroForm({ w: 570, h: 250 }, true)).toMatchObject({
            small: false,
            zoom: 1,
        });
        expect(heroForm({ w: 570, h: 159 }, true)).toMatchObject({
            small: false,
            zoom: 0.75,
            ribbon: true,
        });
        expect(heroForm({ w: 128, h: 109 }, true)).toMatchObject({
            small: true,
            zoom: 0.44,
            ribbon: false,
        });
    });

    it('fits the medallion and the timer into any slot from the minimum up', () => {
        for (let h = 90; h <= 300; h += 1)
            for (const timer of [true, false]) {
                const { zoom } = heroForm({ w: 600, h }, timer);

                expect(160 * zoom + 8 + (timer ? 30 : 0)).toBeLessThanOrEqual(
                    h
                );
            }
    });
});

describe('heroForm with a portrait size', () => {
    const roomy = { w: 900, h: 300 };

    it('scales the medallion alone', () => {
        expect(heroForm(roomy, true, 1.5).zoom).toBe(1.5);
        expect(heroForm(roomy, true, 0.8).zoom).toBe(0.8);
    });

    it('holds a bigger medallion to the slot', () => {
        const { zoom } = heroForm({ w: 900, h: 198 }, true, 1.5);

        expect(zoom).toBe(1);
        expect(160 * zoom + 8 + 30).toBeLessThanOrEqual(198);
    });

    it('drops the ribbon rather than push it under the portrait', () => {
        expect(heroForm({ w: 560, h: 300 }, true).ribbon).toBe(true);
        expect(heroForm({ w: 560, h: 300 }, true, 1.5).ribbon).toBe(false);
    });
});
