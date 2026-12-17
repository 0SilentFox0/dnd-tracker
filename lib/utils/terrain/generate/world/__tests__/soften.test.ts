import { describe, expect, it } from 'vitest';

import { SEA, softenBiomes } from '@/lib/utils/terrain/generate/world/soften';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';

describe('softenBiomes', () => {
    const build = () => {
        const masks = createMaskSet(40, 10, 1);

        const biome = new Uint8Array(400).fill(1);

        for (let y = 0; y < 10; y++) for (let x = 20; x < 40; x++) biome[y * 40 + x] = 2;

        for (let y = 0; y < 10; y++) biome[y * 40 + 39] = SEA;

        softenBiomes(biome, masks, [1, 2], 3);

        return { masks, biome };
    };

    it('feathers the border and keeps interiors solid', () => {
        const { masks } = build();

        const upper = (x: number) => masks.data[0][(5 * 40 + x) * 4 + 2];

        expect(upper(5)).toBe(0);
        expect(upper(35)).toBe(255);
        expect(upper(20)).toBeGreaterThan(40);
        expect(upper(20)).toBeLessThan(215);
    });

    it('lower layer stays opaque and sea is untouched', () => {
        const { masks } = build();

        expect(masks.data[0][(5 * 40 + 20) * 4 + 1]).toBe(255);
        expect(masks.data[0][(5 * 40 + 39) * 4 + 2]).toBe(0);
    });
});
