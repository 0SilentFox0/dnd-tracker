import { describe, expect, it } from 'vitest';

import { partsOf, planesOf } from '@/lib/utils/terrain/settlement/parts';
import type { SBuilding } from '@/types/maps/terrain';

const base = { x: 0, y: 0, w: 30, h: 20, a: 0.5, hip: false, rk: 'slate' as const, wings: [] as SBuilding['wings'] };

describe('settlement parts', () => {
    it('adds a cut part per wing, turned by a quarter', () => {
        const ps = partsOf({ ...base, wings: [{ c: 2, ww: 10, wl: 14, sd: 1, hip: false }] });

        expect(ps).toHaveLength(2);
        expect(ps[1].cut).toBe(true);
        expect(ps[1].a).toBeCloseTo(0.5 + Math.PI / 2, 12);
    });

    it('returns explicit parts untouched', () => {
        const parts = [{ x: 1, y: 1, w: 2, h: 2, a: 0 }];

        expect(partsOf({ ...base, parts })).toBe(parts);
    });

    it('planesOf: hip 4 planes, gable 2, pyramid ridge has no length', () => {
        const p = { x: 0, y: 0, w: 30, h: 20, a: 0 };

        expect(planesOf({ ...p, hip: true }).planes).toHaveLength(4);
        expect(planesOf(p).planes).toHaveLength(2);

        const [r0, r1] = planesOf({ ...p, hip: true, pyr: true }).ridge;

        expect(r0[0] - r1[0]).toBeCloseTo(0, 12);
    });
});
