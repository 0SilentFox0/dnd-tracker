import { describe, expect, it } from 'vitest';

import { buildingPolygon, polygonBounds } from '@/lib/utils/terrain/buildings/geometry';
import type { Building } from '@/types/terrain';

const base: Building = { id: 'a', x: 100, y: 100, w: 40, h: 20, r: 0, shape: 'rect', roof: 'roof-slate' };

describe('buildingPolygon', () => {
    it('L shape has 6 vertices', () => {
        expect(buildingPolygon({ ...base, shape: 'L' })).toHaveLength(6);
    });

    it('rect has 4 and round has 16 vertices', () => {
        expect(buildingPolygon(base)).toHaveLength(4);
        expect(buildingPolygon({ ...base, shape: 'round' })).toHaveLength(16);
    });

    it('90 degree rotation swaps the bbox dimensions', () => {
        const a = polygonBounds(buildingPolygon(base));

        const b = polygonBounds(buildingPolygon({ ...base, r: Math.PI / 2 }));

        expect(a.w).toBeCloseTo(40);
        expect(a.h).toBeCloseTo(20);
        expect(b.w).toBeCloseTo(20);
        expect(b.h).toBeCloseTo(40);
    });
});
