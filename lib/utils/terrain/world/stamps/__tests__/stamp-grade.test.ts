import { describe, expect, it } from 'vitest';

import { BIOME_TINT, biomeTint, GRASS_TINT } from '../stamp-grade';

const zero = { desert: 0, snow: 0, jungle: 0, swamp: 0, steppe: 0, badlands: 0, ash: 0, volcanic: 0, savanna: 0, necrotic: 0, cave: 0, glowmoss: 0 };

describe('biomeTint', () => {
    it('is the grass tint with no biome mask', () => {
        const r = biomeTint(zero);

        expect(r.tint).toEqual(GRASS_TINT);
        expect(r.grassy).toBe(true);
    });

    it('is the biome tint where one biome is full', () => {
        const r = biomeTint({ ...zero, desert: 1 });

        r.tint.forEach((c, i) => expect(c).toBeCloseTo(BIOME_TINT.desert[i]));
        expect(r.grassy).toBe(false);
    });

    it.each(['necrotic', 'cave', 'glowmoss'] as const)('pulls stamps to the %s tint, not grass', (k) => {
        const r = biomeTint({ ...zero, [k]: 1 });

        r.tint.forEach((c, i) => expect(c).toBeCloseTo(BIOME_TINT[k][i]));
        expect(r.grassy).toBe(false);
        expect(BIOME_TINT[k]).not.toEqual(GRASS_TINT);
    });

    it('blends two biomes and savanna counts as grassy', () => {
        const mix = biomeTint({ ...zero, snow: 0.5, jungle: 0.5 });

        expect(mix.tint[0]).toBeGreaterThan(BIOME_TINT.jungle[0]);
        expect(mix.tint[0]).toBeLessThan(BIOME_TINT.snow[0]);
        expect(biomeTint({ ...zero, savanna: 1 }).grassy).toBe(true);
    });
});
