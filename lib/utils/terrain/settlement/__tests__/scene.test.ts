import { describe, expect, it } from 'vitest';

import { emptyScene } from '@/lib/utils/terrain/scene';
import {
    coastFns,
    emptyLocationScene,
    emptySettlement,
    normalizeLocationScene,
    roundSettlement,
    settlementScale,
    settlementSize,
} from '@/lib/utils/terrain/settlement/scene';

describe('settlement scene', () => {
    it('settlementSize keeps the aspect on the long edge', () => {
        expect(settlementSize('medium', { w: 4096, h: 2926 })).toEqual({ w: 1400, h: 1000 });
        expect(settlementSize('large', { w: 1365, h: 4096 })).toEqual({ w: 667, h: 2000 });
    });

    it('emptyLocationScene is an empty location', () => {
        const s = emptyLocationScene({ w: 4096, h: 2926 }, 5);

        expect(s.mode).toBe('location');
        expect(s.materials).toEqual([]);
        expect(s.settlement?.houses).toEqual([]);
        expect(settlementScale(s)).toBeCloseTo(4096 / 1400, 9);
    });

    it('normalizeLocationScene migrates a legacy scene and keeps a new one by reference', () => {
        const legacy = {
            ...emptyScene('location', { w: 2000, h: 1000 }, 'ink', 9, 'grass'),
            materials: ['cobble'],
            buildings: [],
        };

        const n = normalizeLocationScene(legacy);

        expect(n.settlement).toBeDefined();
        expect(n.size).toEqual(legacy.size);
        expect(n.seed).toBe(9);
        expect(n.style).toBe('ink');
        expect(n.materials).toEqual([]);
        expect(normalizeLocationScene(n)).toBe(n);
    });

    it('roundSettlement rounds coordinates to 0.1 and leaves ids', () => {
        const s = emptySettlement({ w: 100, h: 100 }, 'k');

        s.nextId = 7;
        s.roads.push({ id: 3, pts: [[1.234, 5.678]], w: 3.04, kind: 'dirt' });

        const r = roundSettlement(s);

        expect(r.roads[0].pts[0]).toEqual([1.2, 5.7]);
        expect(r.roads[0].w).toBe(3);
        expect(r.roads[0].id).toBe(3);
        expect(r.nextId).toBe(7);
    });

    it('coastFns is null without a coast and consistent with one', () => {
        const s = emptySettlement({ w: 1400, h: 1000 }, 'alpha');

        expect(coastFns(s)).toBeNull();

        s.coast = { side: 1, base: 140, amp: 60, off: 10, len: 1000, pts: [] };

        const f = coastFns(s)!;

        const [u, v] = f.toLocal(...f.toWorld(300, 50));

        expect([u, v]).toEqual([300, 50]);
        expect(Number.isFinite(f.coastV(300))).toBe(true);
    });
});
