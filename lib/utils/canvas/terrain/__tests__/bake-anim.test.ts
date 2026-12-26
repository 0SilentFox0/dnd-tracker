import { beforeEach, describe, expect, it, vi } from 'vitest';

import { worldSlot } from '@/lib/constants/terrain/world-channels';
import { bakeAnimMask } from '@/lib/utils/canvas/terrain/bake/bake';
import { generateSettlement } from '@/lib/utils/terrain/generate/settlement';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { emptyLocationScene } from '@/lib/utils/terrain/settlement/scene';
import { emptyWorldScene } from '@/lib/utils/terrain/world/scene';

const encoded = vi.hoisted(() => ({ pixels: null as Uint8ClampedArray | null }));

vi.mock('@/lib/utils/canvas/terrain/bake/png', () => ({
    encodeMaskPng: vi.fn(async (data: Uint8ClampedArray) => {
        encoded.pixels = data;

        return new Blob(['x']);
    }),
}));

beforeEach(() => {
    encoded.pixels = null;
});

describe('bakeAnimMask', () => {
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
