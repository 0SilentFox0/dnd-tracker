import { describe, expect, it } from 'vitest';

import { riverCover } from '../river-cover';

import { worldSlot } from '@/lib/constants/terrain/world-channels';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { worldAnimMaskPixels } from '@/lib/utils/terrain/world/anim-mask';
import type { TerrainPath } from '@/types/maps/terrain';

const river: TerrainPath = { kind: 'river', pts: [[0, 500], [1000, 500]], w: 60 };

describe('riverCover', () => {
    it('covers the river centre, fades at the banks and ignores roads', () => {
        const cover = riverCover([river], { w: 1000, h: 1000 }, 100, 100);

        expect(cover[50 * 100 + 90]).toBe(1);
        expect(cover[10 * 100 + 90]).toBe(0);
        expect(riverCover([{ ...river, kind: 'road' }], { w: 1000, h: 1000 }, 100, 100).every((v) => v === 0)).toBe(true);
    });

    it('turns river cells into water in the player anim mask', () => {
        const set = createMaskSet(200, 200, 3);

        const land = worldSlot('land');

        for (let i = 0; i < 200 * 200; i++) set.data[land.mask][i * 4 + land.channel] = 255;

        const plain = worldAnimMaskPixels(set, 'color', 1);

        const wet = worldAnimMaskPixels(set, 'color', 1, (w, h) => riverCover([river], { w: 1000, h: 1000 }, w, h));

        const at = (px: { w: number; rgba: Uint8ClampedArray }, x: number, y: number) => px.rgba[(y * px.w + x) * 4];

        expect(at(plain, 150, 100)).toBeGreaterThan(250);
        expect(at(wet, 150, 100)).toBeLessThan(10);
        expect(at(wet, 150, 20)).toBe(at(plain, 150, 20));
    });
});
