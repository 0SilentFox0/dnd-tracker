import { describe, expect, it } from 'vitest';

import { generateSettlementRaw } from '@/lib/utils/terrain/generate/settlement';
import type { SettlementKind } from '@/types/maps/terrain';

const gen = (seedKey: string, kind: SettlementKind, w = 1400, h = 1000, wall = true, river = true, coast = false) =>
    generateSettlementRaw({ seedKey, kind, w, h, wall, river, coast });

describe('town and city generator', () => {
    it('builds the wall ring and gates per kind', () => {
        const town = gen('alpha', 'town');

        const city = gen('alpha', 'city');

        expect(town.wallPoly).toHaveLength(26);
        expect(town.gates).toHaveLength(3);
        expect(city.wallPoly).toHaveLength(30);
        expect(city.gates).toHaveLength(4);
    });

    it('places the cathedral exactly once and a castle when a cell fits', () => {
        for (const seed of ['alpha', '42', 'mill']) {
            const M = gen(seed, 'city');

            expect(M.houses.filter((b) => b.kind === 'cathedral')).toHaveLength(1);

            if (M.castle) {
                expect(M.houses.filter((b) => b.kind === 'keep')).toHaveLength(1);
                expect(M.towers.length).toBeGreaterThan(0);
            }
        }
    });

    it('keeps every building inside the map on extreme aspects', () => {
        for (const kind of ['town', 'city'] as const) {
            for (const [w, h] of [[2000, 667], [667, 2000]]) {
                const t = performance.now();

                const M = gen('mill', kind, w, h);

                expect(performance.now() - t).toBeLessThan(2000);

                for (const b of M.houses) {
                    expect(b.x).toBeGreaterThanOrEqual(0);
                    expect(b.x).toBeLessThanOrEqual(w);
                    expect(b.y).toBeGreaterThanOrEqual(0);
                    expect(b.y).toBeLessThanOrEqual(h);
                }
            }
        }
    });
});
