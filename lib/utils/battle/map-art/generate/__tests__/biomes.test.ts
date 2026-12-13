import { describe, expect, it } from 'vitest';

import { BIOMES } from '../biomes';
import { floorCodes } from '../floor-codes';
import { GEN_DEFAULTS } from '../types';
import { validateGenParams } from '../validate';

import { AMBIENT_TINTS } from '@/lib/constants/map-art/lights';
import { stampDef } from '@/lib/constants/map-art/stamps';

const dims = { cols: 20, rows: 20, gridType: 'square' as const };

const entries = Object.entries(BIOMES);

// all three grass variants are the same calm green, so the whole family may mix
describe('BIOMES', () => {
    it.each(entries)('%s references existing floor families', (_k, b) => {
        const families = [
            ...b.ground.map((g) => g.family),
            b.water.deep,
            b.water.shallow,
            b.roadFamily,
            b.clearing,
        ];

        for (const f of families) expect(floorCodes(f), f).not.toHaveLength(0);
    });

    it.each(entries)('%s ground uses single curated tiles, not whole families', (_k, b) => {
        for (const g of b.ground)
            if (g.family !== 'grass') expect(floorCodes(g.family), g.family).toHaveLength(1);
    });

    it.each(entries)('%s keeps the neon shallow-water art out of the palette', (_k, b) => {
        expect(b.water.shallow).not.toBe('water-shallow');
    });

    it.each(entries)('%s pool has existing square stamps', (_k, b) => {
        for (const e of b.pool) {
            const def = stampDef(e.stamp);

            expect(def, e.stamp).toBeDefined();
            expect(def?.cols).toBe(def?.rows);
        }
    });

    it.each(entries)('%s has positive weights and valid tints', (_k, b) => {
        for (const w of [...b.ground, ...b.pool]) expect(w.weight).toBeGreaterThan(0);

        const ids = AMBIENT_TINTS.map((t) => t.id) as string[];

        for (const id of Object.values(b.ambientTint)) expect(ids).toContain(id);
    });

    it('keeps the swamp banks apart from the swamp ground', () => {
        const ground = new Set(BIOMES.swamp.ground.flatMap((g) => floorCodes(g.family)));

        for (const code of floorCodes(BIOMES.swamp.water.shallow)) expect(ground.has(code)).toBe(false);
    });

    it('keeps the swamp road off the loud dirt-path orange', () => {
        expect(BIOMES.swamp.roadFamily).not.toBe('dirt-path');
    });

    it('orders density factors', () => {
        for (const b of Object.values(BIOMES))
            expect(b.densityFactor.sparse).toBeLessThan(b.densityFactor.dense);
    });
});

describe('site validation against biomes', () => {
    it('rejects a village in a forest', () => {
        const codes = validateGenParams(
            { ...GEN_DEFAULTS, biome: 'forest', site: 'village', road: true },
            dims
        ).map((i) => i.code);

        expect(codes).toContain('siteNotAllowed');
    });

    it('accepts a village in a meadow with a road', () => {
        expect(
            validateGenParams(
                { ...GEN_DEFAULTS, biome: 'meadow', site: 'village', road: true },
                dims
            )
        ).toEqual([]);
    });
});
