import { describe, expect, it } from 'vitest';

import { HUD_ZONES } from '@/lib/constants/battle/hud';
import {
    overlapsOf,
    sharesScreen,
    zoneRect,
} from '@/lib/utils/battle/hud-layout';
import type { HudZone } from '@/types/battle/interface';

describe('zoneRect', () => {
    it('grows from the anchor towards the screen', () => {
        expect(zoneRect({ z: 'tl', w: 4, h: 2 })).toEqual({
            x: 0,
            y: 0,
            w: 4,
            h: 2,
        });
        expect(zoneRect({ z: 'br', w: 11, h: 3 })).toEqual({
            x: 21,
            y: 15,
            w: 11,
            h: 3,
        });
        expect(zoneRect({ z: 'tc', w: 10, h: 2 })).toEqual({
            x: 11,
            y: 0,
            w: 10,
            h: 2,
        });
        expect(zoneRect({ z: 'l3', w: 2, h: 2 })).toEqual({
            x: 0,
            y: 12,
            w: 2,
            h: 2,
        });
    });

    it('stays inside 32x18 for every zone and any size', () => {
        for (const z of Object.keys(HUD_ZONES) as HudZone[])
            for (const [w, h] of [
                [1, 1],
                [20, 12],
                [32, 18],
                [40, 30],
            ]) {
                const r = zoneRect({ z, w, h });

                expect(r.x).toBeGreaterThanOrEqual(0);
                expect(r.y).toBeGreaterThanOrEqual(0);
                expect(r.x + r.w).toBeLessThanOrEqual(32);
                expect(r.y + r.h).toBeLessThanOrEqual(18);
            }
    });
});

describe('overlaps', () => {
    it('counts only blocks that can be on one screen', () => {
        expect(sharesScreen({}, 'palette', 'audio')).toBe(false);
        expect(sharesScreen({}, 'palette', 'log')).toBe(true);

        const place = { z: 'r3' as const, w: 5, h: 5 };

        expect(overlapsOf({ palette: place, audio: place })).toEqual([]);
        expect(overlapsOf({ palette: place, log: place })).toEqual([
            ['palette', 'log'],
        ]);
    });

    it('ignores blocks that are off', () => {
        expect(overlapsOf({ log: null, dm: { z: 'r1', w: 7, h: 12 } })).toEqual(
            []
        );
    });
});
