import { describe, expect, it } from 'vitest';

import { terrainSceneSchema } from '@/lib/schemas/maps/terrain';
import { generateSettlement, generateSettlementRaw } from '@/lib/utils/terrain/generate/settlement';
import { KIND_PARAMS } from '@/lib/utils/terrain/generate/settlement/kinds';
import { marketStalls } from '@/lib/utils/terrain/generate/settlement/stalls';
import { pip } from '@/lib/utils/terrain/settlement/geometry';
import { emptyLocationScene } from '@/lib/utils/terrain/settlement/scene';
import type { SettlementKind } from '@/types/maps/terrain';

const opts = (seedKey: string, kind: SettlementKind, wall = true, river = true, coast = false, w = 1400, h = 1000) => ({
    seedKey,
    kind,
    w,
    h,
    wall,
    river,
    coast,
});

describe('settlement kinds', () => {
    it('keeps village, town and city at the prototype values', () => {
        expect(KIND_PARAMS.village).toMatchObject({ houseCap: 62, rearCap: 70, branches: [5, 7], churchP: 1, rw: 58 });
        expect(KIND_PARAMS.town.rings).toHaveLength(3);
        expect(KIND_PARAMS.city.rings).toHaveLength(4);
    });

    it('hamlet is a smaller village', () => {
        for (const seed of ['alpha', '42', 'mill']) {
            const v = generateSettlementRaw(opts(seed, 'village', false));

            const h = generateSettlementRaw(opts(seed, 'hamlet', false));

            expect(h.houses.length).toBeLessThanOrEqual(v.houses.length * 0.75 + 2);
        }
    });

    it('capital is bigger than a city with five gates', () => {
        const t = performance.now();

        const cap = generateSettlementRaw(opts('alpha', 'capital', true, true, false, 2000, 1400));

        expect(performance.now() - t).toBeLessThan(3000);

        const city = generateSettlementRaw(opts('alpha', 'city', true, true, false, 2000, 1400));

        expect(cap.gates).toHaveLength(5);
        expect(cap.houses.length).toBeGreaterThan(city.houses.length);
    });

    it('clear keeps water but drops everything built', () => {
        const full = generateSettlement(opts('alpha', 'town', true, true, true));

        const clear = generateSettlement({ ...opts('alpha', 'town', true, true, true), clear: true });

        for (const k of ['houses', 'roads', 'trees', 'stalls', 'fields', 'docks', 'boats'] as const) expect(clear.settlement[k]).toHaveLength(0);

        expect(clear.settlement.wallPoly).toBeNull();
        expect(clear.settlement.river).toEqual(full.settlement.river);
        expect(clear.settlement.coast).toEqual(full.settlement.coast);
        expect(clear.settlement.ponds).toEqual(full.settlement.ponds);
    });

    it('market stalls stay on the plaza, capped and deterministic', () => {
        const M = generateSettlementRaw(opts('alpha', 'city'));

        const a = marketStalls(M);

        expect(a).toEqual(marketStalls(M));
        expect(a.length).toBeGreaterThan(0);
        expect(a.length).toBeLessThanOrEqual(16);

        for (const s of a) expect(pip(M.plazas[0], s.x, s.y)).toBe(true);
    });

    it('a generated capital with river, coast and wall passes the scene schema under 600 KB', () => {
        const { settlement } = generateSettlement(opts('alpha', 'capital', true, true, true, 2000, 1400));

        expect(JSON.stringify(settlement).length).toBeLessThan(600_000);

        const scene = emptyLocationScene({ w: 4096, h: 2926 }, 3);

        scene.settlement = settlement;

        const r = terrainSceneSchema.safeParse(scene);

        expect(r.success, JSON.stringify(r.success ? '' : r.error.issues.slice(0, 3))).toBe(true);
    });
});
