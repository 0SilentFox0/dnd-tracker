import { describe, expect, it } from 'vitest';

import { GEN_DEFAULTS } from '../types';
import { validateGenParams } from '../validate';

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
