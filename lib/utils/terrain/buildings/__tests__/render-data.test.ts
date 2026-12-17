import { describe, expect, it } from 'vitest';

import { BUILDING_STRIDE, buildingInstances } from '@/lib/utils/terrain/buildings/render-data';
import type { Building } from '@/types/terrain';

const b: Building = { id: 'a', x: 10, y: 20, w: 12, h: 30, r: 0.5, shape: 'L', roof: 'roof-lead', floors: 2 };

describe('buildingInstances', () => {
    it('packs one stride per building', () => {
        const out = buildingInstances([b, { ...b, id: 'b' }], 'color');

        expect(out).toHaveLength(BUILDING_STRIDE * 2);
        expect([out[0], out[1], out[2], out[3]]).toEqual([10, 20, 12, 30]);
        expect(out[5]).toBe(1);
        expect(out[6]).toBe(4);
    });

    it('puts the ridge along the longer side and flags ink style', () => {
        const ink = buildingInstances([b], 'ink');

        expect(ink[8]).toBeCloseTo(0.5 + Math.PI / 2);
        expect(ink[12]).toBe(1);
        expect(buildingInstances([b], 'color')[12]).toBe(0);
    });

    it('scales shadow with floors and varies seed by id', () => {
        const one = buildingInstances([{ ...b, floors: 1 }], 'color');

        const three = buildingInstances([{ ...b, floors: 3 }], 'color');

        expect(three[9]).toBeCloseTo(one[9] * 3);
        expect(buildingInstances([{ ...b, id: 'z' }], 'color')[14]).not.toBe(one[14]);
    });
});
