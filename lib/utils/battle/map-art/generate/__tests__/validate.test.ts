import { describe, expect, it } from 'vitest';

import { GEN_DEFAULTS } from '../types';
import { resolveGenPatch, validateGenParams, villageBiomeFor } from '../validate';

import type { MapDims } from '@/lib/utils/battle/map-art/scene';

const dims: MapDims = { cols: 20, rows: 20, gridType: 'square' };

const codes = (p = GEN_DEFAULTS, d = dims) =>
    validateGenParams(p, d).map((i) => i.code);

describe('validateGenParams', () => {
    it('accepts the defaults', () => {
        expect(codes()).toEqual([]);
    });

    it('rejects a hex grid', () => {
        expect(codes(GEN_DEFAULTS, { ...dims, gridType: 'hex' })).toContain(
            'gridNotSquare'
        );
    });

    it('rejects sides outside the battle limits', () => {
        expect(codes(GEN_DEFAULTS, { ...dims, cols: 3 })).toContain(
            'sizeOutOfRange'
        );
        expect(codes(GEN_DEFAULTS, { ...dims, rows: 61 })).toContain(
            'sizeOutOfRange'
        );
    });

    it('requires a road for a village', () => {
        expect(codes({ ...GEN_DEFAULTS, site: 'village', road: false })).toContain(
            'villageNeedsRoad'
        );
    });
});

describe('villageBiomeFor', () => {
    it('keeps a village biome and falls back to the first one in GEN_BIOMES', () => {
        expect(villageBiomeFor('snow')).toBe('snow');
        expect(villageBiomeFor('meadow')).toBe('meadow');
        expect(villageBiomeFor('forest')).toBe('meadow');
        expect(villageBiomeFor('swamp')).toBe('meadow');
    });
});

describe('resolveGenPatch', () => {
    it('picks village in forest -> meadow + road, two adjustments', () => {
        const { params, adjusted } = resolveGenPatch(GEN_DEFAULTS, { site: 'village' });

        expect(params).toMatchObject({ biome: 'meadow', road: true, site: 'village' });
        expect(adjusted).toEqual([
            { field: 'road', to: true },
            { field: 'biome', to: 'meadow' },
        ]);
    });

    it('picks village in snow without road -> road only', () => {
        const prev = { ...GEN_DEFAULTS, biome: 'snow' } as const;

        const { params, adjusted } = resolveGenPatch(prev, { site: 'village' });

        expect(params).toMatchObject({ biome: 'snow', road: true, site: 'village' });
        expect(adjusted).toEqual([{ field: 'road', to: true }]);
    });

    it('road off with village -> site none, reason road', () => {
        const prev = { ...GEN_DEFAULTS, biome: 'meadow', road: true, site: 'village' } as const;

        const { params, adjusted } = resolveGenPatch(prev, { road: false });

        expect(params.site).toBe('none');
        expect(adjusted).toEqual([{ field: 'site', to: 'none', reason: 'road' }]);
    });

    it('biome swamp with village -> site none, reason biome', () => {
        const prev = { ...GEN_DEFAULTS, biome: 'meadow', road: true, site: 'village' } as const;

        const { params, adjusted } = resolveGenPatch(prev, { biome: 'swamp' });

        expect(params).toMatchObject({ biome: 'swamp', site: 'none' });
        expect(adjusted).toEqual([{ field: 'site', to: 'none', reason: 'biome' }]);
    });

    it('no-op patch -> same params reference, no adjustments', () => {
        const { params, adjusted } = resolveGenPatch(GEN_DEFAULTS, { biome: 'forest' });

        expect(params).toBe(GEN_DEFAULTS);
        expect(adjusted).toEqual([]);
    });
});
