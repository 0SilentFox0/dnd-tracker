import { beforeEach, describe, expect, it, vi } from 'vitest';

import { bakeAnimMask } from '../bake';

import { worldSlot } from '@/lib/constants/terrain/world-channels';
import { generateSettlement } from '@/lib/utils/terrain/generate/settlement';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { emptyScene } from '@/lib/utils/terrain/scene';
import { emptyLocationScene } from '@/lib/utils/terrain/settlement/scene';
import { emptyWorldScene } from '@/lib/utils/terrain/world/scene';

const encoded = vi.hoisted(() => ({ pixels: null as Uint8ClampedArray | null }));

vi.mock('@/lib/utils/canvas/terrain/png', () => ({
    encodeMaskPng: vi.fn(async (data: Uint8ClampedArray) => {
        encoded.pixels = data;

        return new Blob(['x']);
    }),
}));

const SIZE = { w: 4, h: 1 };

beforeEach(() => {
    encoded.pixels = null;
});

describe('bakeAnimMask', () => {
    it('animates the open ocean base where no material covers it', async () => {
        const scene = { ...emptyScene('world', SIZE, 'color', 1, 'ocean'), materials: ['grass'] };

        const masks = createMaskSet(4, 1, 1);

        masks.data[0][0 * 4] = 255;
        masks.data[0][1 * 4] = 100;

        const blob = await bakeAnimMask(scene as never, masks);

        expect(blob).not.toBeNull();

        const px = encoded.pixels as Uint8ClampedArray;

        expect(px[0]).toBe(0);
        expect(px[4]).toBe(155);
        expect(px[8]).toBe(255);
        expect(px[12]).toBe(255);
    });

    it('returns null when nothing animates', async () => {
        const scene = { ...emptyScene('world', SIZE, 'color', 1, 'land'), materials: ['forest-floor'] };

        expect(await bakeAnimMask(scene as never, createMaskSet(4, 1, 1))).toBeNull();
    });

    it.each([
        ['color', 244],
        ['ink', 144],
    ] as const)('encodes the world anim mask for %s even without snow or hell', async (style, marker) => {
        const scene = emptyWorldScene({ w: 8, h: 8 }, style, 1);

        const masks = createMaskSet(8, 8, 3);

        const land = worldSlot('land');

        for (let i = 0; i < 64; i++) masks.data[land.mask][i * 4 + land.channel] = 255;

        expect(await bakeAnimMask(scene, masks)).not.toBeNull();

        const px = encoded.pixels as Uint8ClampedArray;

        expect(px[3]).toBe(marker);
        expect(px[(4 * 8 + 4) * 4]).toBeGreaterThan(0);
        expect(px[(4 * 8 + 4) * 4 + 1]).toBe(0);
    });

    it('bakes the settlement water mask and skips scenes without water', async () => {
        const base = emptyLocationScene({ w: 1400, h: 1000 }, 1);

        const withRiver = { ...base, settlement: generateSettlement({ seedKey: 'alpha', kind: 'village', w: 1400, h: 1000, wall: false, river: true, coast: false }).settlement };

        expect(await bakeAnimMask(withRiver, createMaskSet(4, 1, 1))).not.toBeNull();
        expect((encoded.pixels as Uint8ClampedArray)[3]).toBe(150);
        expect(await bakeAnimMask(base, createMaskSet(4, 1, 1))).toBeNull();
    });
});
