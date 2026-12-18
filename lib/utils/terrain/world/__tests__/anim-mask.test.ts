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
        expect(animFormatOf(Uint8ClampedArray.from([0, 0, 0, 200]))).toBe('world-color');
        expect(animFormatOf(Uint8ClampedArray.from([0, 0, 0, 100]))).toBe('world-ink');
        expect(animFormatOf(Uint8ClampedArray.from([0, 0, 0, 255]))).toBe('legacy');
        expect(animFormatOf(Uint8ClampedArray.from([0, 0, 0, 0]))).toBe('legacy');
    });

    it('works on small masks', () => {
        const { w, h, rgba } = worldAnimMaskPixels(createMaskSet(192, 128, 3), 'color');

        expect([w, h]).toEqual([192, 128]);
        expect(rgba[0]).toBe(0);
    });
});
