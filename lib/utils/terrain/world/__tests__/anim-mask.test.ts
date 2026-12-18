import { describe, expect, it } from 'vitest';

import { worldSlot } from '@/lib/constants/terrain/world-channels';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { animFormatOf, worldAnimMaskPixels } from '@/lib/utils/terrain/world/anim-mask';

describe('worldAnimMaskPixels', () => {
    const set = createMaskSet(1024, 683, 3);

    const land = worldSlot('land');

    const hell = worldSlot('hell');

    for (let i = 0; i < 1024 * 683; i++) {
        set.data[land.mask][i * 4 + land.channel] = 255;
        set.data[hell.mask][i * 4 + hell.channel] = 255;
    }

    it('downsamples to 512 and packs channels', () => {
        const { w, h, rgba } = worldAnimMaskPixels(set, 'color');

        const c = ((h >> 1) * w + (w >> 1)) * 4;

        expect([w, h]).toEqual([512, 342]);
        expect(rgba[c]).toBeGreaterThan(250);
        expect(rgba[c + 1]).toBe(0);
        expect(rgba[c + 2]).toBe(255);
        expect(rgba[3]).toBe(200);
        expect(worldAnimMaskPixels(set, 'ink').rgba[3]).toBe(100);
    });

    it('recognises the format marker', () => {
        const of = (a: number) => animFormatOf(Uint8ClampedArray.from([0, 0, 0, a]));

        expect(of(200)).toEqual({ kind: 'world', style: 'color', worldScale: 1 });
        expect(of(100)).toEqual({ kind: 'world', style: 'ink', worldScale: 1 });
        expect(of(255).kind).toBe('legacy');
        expect(of(0).kind).toBe('legacy');
        expect(of(204).kind).toBe('legacy');
        expect(of(104).kind).toBe('legacy');
    });

    it('round-trips the world scale through the marker', () => {
        for (const style of ['color', 'ink'] as const) {
            for (const worldScale of [1, 2, 3, 4] as const) {
                const { rgba } = worldAnimMaskPixels(createMaskSet(64, 64, 3), style, worldScale);

                expect(animFormatOf(rgba)).toEqual({ kind: 'world', style, worldScale });
            }
        }

        expect(worldAnimMaskPixels(createMaskSet(64, 64, 3), 'color', 3).rgba[3]).toBe(202);
        expect(worldAnimMaskPixels(createMaskSet(64, 64, 3), 'ink', 4).rgba[3]).toBe(103);
    });

    it('works on small masks', () => {
        const { w, h, rgba } = worldAnimMaskPixels(createMaskSet(192, 128, 3), 'color');

        expect([w, h]).toEqual([192, 128]);
        expect(rgba[0]).toBe(0);
    });
});
