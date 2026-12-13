import { describe, expect, it } from 'vitest';

import { GEN_DEFAULTS } from '../types';
import {
    availableSites,
    normalizeGenParams,
    validateGenParams,
} from '../validate';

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

describe('availableSites', () => {
    it.each([
        [{ biome: 'forest', road: true }, ['none', 'camp']],
        [{ biome: 'meadow', road: false }, ['none', 'camp']],
        [{ biome: 'meadow', road: true }, ['none', 'camp', 'village']],
    ] as const)('%j', (p, expected) => {
        expect(availableSites(p)).toEqual(expected);
    });
});

describe('normalizeGenParams', () => {
    it('drops a village without a road', () => {
        const p = { ...GEN_DEFAULTS, biome: 'meadow', site: 'village', road: false } as const;

        expect(normalizeGenParams(p).site).toBe('none');
    });

    it('drops a village in a biome without villages', () => {
        const p = { ...GEN_DEFAULTS, biome: 'forest', site: 'village', road: true } as const;

        expect(normalizeGenParams(p).site).toBe('none');
    });

    it('keeps a camp and returns the same reference when nothing changes', () => {
        const p = { ...GEN_DEFAULTS, site: 'camp' } as const;

        expect(normalizeGenParams(p)).toBe(p);
    });
});
