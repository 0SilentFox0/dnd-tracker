import { describe, expect, it } from 'vitest';

import { generateSettlementRaw } from '@/lib/utils/terrain/generate/settlement';
import { rectCorners } from '@/lib/utils/terrain/settlement/geometry';
import { partsOf } from '@/lib/utils/terrain/settlement/parts';
import type { SettlementKind } from '@/types/maps/terrain';

const gen = (seedKey: string, w = 1400, h = 1000, kind: SettlementKind = 'village', river = true, coast = false) =>
    generateSettlementRaw({ seedKey, kind, w, h, wall: false, river, coast });

describe('village generator', () => {
    it('is deterministic per seed and differs between seeds', () => {
        expect(gen('alpha')).toEqual(gen('alpha'));
        expect(gen('alpha').houses.map((b) => b.x)).not.toEqual(gen('beta').houses.map((b) => b.x));
    });

    it('keeps houses dry and inside the map', () => {
        const M = gen('alpha', 1400, 1000, 'village', true, true);

        expect(M.houses.length).toBeGreaterThan(20);

        for (const b of M.houses) {
            expect(b.x).toBeGreaterThan(0);
            expect(b.x).toBeLessThan(1400);
            expect(b.y).toBeGreaterThan(0);
            expect(b.y).toBeLessThan(1000);

            for (const p of partsOf(b)) for (const [x, y] of rectCorners(p)) {
                expect(x).toBeGreaterThan(-30);
                expect(x).toBeLessThan(1430);
                expect(y).toBeGreaterThan(-30);
                expect(y).toBeLessThan(1030);
            }
        }
    });

    it('stays in bounds and fast on extreme aspects (Review Focus 1)', () => {
        for (const [w, h] of [[2000, 667], [667, 2000]]) {
            const t = performance.now();

            const M = gen('mill', w, h);

            expect(performance.now() - t).toBeLessThan(2000);

            for (const b of M.houses) {
                expect(b.x).toBeGreaterThanOrEqual(0);
                expect(b.x).toBeLessThanOrEqual(w);
                expect(b.y).toBeGreaterThanOrEqual(0);
                expect(b.y).toBeLessThanOrEqual(h);
            }
        }
    });

    it('hamlet is a village until the generator learns otherwise', () => {
        expect(gen('alpha', 1000, 720, 'hamlet').houses.length).toBeGreaterThan(5);
    });

    it('assigns unique ids and advances nextId', () => {
        const M = gen('42');

        const ids = [...M.houses, ...M.roads, ...M.trees, ...M.yards].map((o) => o.id);

        expect(new Set(ids).size).toBe(ids.length);
        expect(M.nextId).toBeGreaterThan(Math.max(...ids));
    });
});
