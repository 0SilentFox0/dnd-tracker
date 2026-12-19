import { describe, expect, it } from 'vitest';

import { mockFactory } from '@/lib/utils/canvas/terrain/settlement/__tests__/mock-ctx';
import { makeHouse } from '@/lib/utils/canvas/terrain/settlement/painted/__tests__/support';
import { buildFacades, FACADE_KINDS, facadeFor, openingsLayout } from '@/lib/utils/canvas/terrain/settlement/painted/facade';

describe('painted facades', () => {
    it('picks stone for churches and keeps, brick for halls', () => {
        expect(facadeFor(makeHouse({ kind: 'church' }))).toBe('stone');
        expect(facadeFor(makeHouse({ kind: 'keep' }))).toBe('stone');
        expect(facadeFor(makeHouse({ kind: 'hall' }))).toBe('brick');
    });

    it('is stable for the same building and uses terracotta plaster for terracotta roofs', () => {
        const b = makeHouse({ rk: 'terracotta' });

        expect(facadeFor(b)).toBe(facadeFor({ ...b }));
        expect(['plaster', 'plaster-ochre']).toContain(facadeFor(b));
    });

    it('draws one tile canvas per facade kind', () => {
        const tiles = buildFacades(mockFactory().createCanvas);

        expect(Object.keys(tiles).sort()).toEqual([...FACADE_KINDS].sort());
    });

    it('lays out openings deterministically from the seed, with at least two windows on a 40 su wall', () => {
        const a = openingsLayout(40, 10, 7, 'house');

        expect(openingsLayout(40, 10, 7, 'house')).toEqual(a);
        expect(a.windows.length).toBeGreaterThanOrEqual(2);
        expect(openingsLayout(40, 10, 8, 'house')).not.toEqual(a);
    });

    it('draws timber beams only on timber facades', () => {
        expect(openingsLayout(30, 10, 1, 'house', 'timber').beams).toBe(true);
        expect(openingsLayout(30, 10, 1, 'house', 'plaster').beams).toBe(false);
    });
});
