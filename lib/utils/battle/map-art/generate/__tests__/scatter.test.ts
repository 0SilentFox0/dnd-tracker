import { describe, expect, it } from 'vitest';

import { BIOMES } from '../biomes';
import { keyAt } from '../draft';
import { scatterPass } from '../passes/scatter';
import { footprintKeys } from '../place';
import { biomeOf, draftOf, params, rngFor } from './helpers';

import { MAP_ART_LIMITS } from '@/lib/constants/map-art/limits';
import { stampDef } from '@/lib/constants/map-art/stamps';
import { UNIT } from '@/lib/utils/battle/grid/layout';
import { stampCells } from '@/lib/utils/battle/map-art/stamp-cells';

const COLS = 30;

const run = (over = {}, cols = COLS, rows = COLS, clear: string[] = []) => {
    const p = params(over);

    const d = draftOf(cols, rows);

    clear.forEach((k) => d.keepClear.add(k));
    scatterPass(d, p, biomeOf(p), rngFor(p));

    return d;
};

const footprintOf = (s: { asset: string; x: number; y: number }) => {
    const def = stampDef(s.asset);

    if (!def) throw new Error(`unknown ${s.asset}`);

    return footprintKeys(def, s.x / UNIT - def.cols / 2, s.y / UNIT - def.rows / 2);
};

describe('scatterPass', () => {
    it('never overlaps, leaves the map or touches kept-clear cells', () => {
        const clear = Array.from({ length: COLS }, (_, x) => keyAt(x, 10));

        const d = run({ density: 'dense' }, COLS, COLS, clear);

        const seen = new Set<string>();

        expect(d.stamps.length).toBeGreaterThan(20);

        for (const s of d.stamps)
            for (const k of footprintOf(s)) {
                expect(seen.has(k)).toBe(false);
                expect(d.keepClear.has(k)).toBe(false);
                seen.add(k);

                const [x, y] = k.split(':').map(Number);

                expect(x).toBeGreaterThanOrEqual(0);
                expect(y).toBeGreaterThanOrEqual(0);
                expect(x).toBeLessThan(COLS);
                expect(y).toBeLessThan(COLS);
            }
    });

    it('respects the density target and the art limit', () => {
        const p = params({ density: 'normal' });

        const target = Math.round(COLS * COLS * BIOMES.forest.baseCover);

        const d = run({ density: 'normal' });

        expect(p.density).toBe('normal');
        expect(d.stamps.length).toBeLessThanOrEqual(target);
        expect(d.stamps.length).toBeLessThanOrEqual(MAP_ART_LIMITS.stamps);
    });

    it('places more stamps when dense than when sparse', () => {
        let sparse = 0;

        let dense = 0;

        for (let seed = 1; seed <= 10; seed++) {
            sparse += run({ seed, density: 'sparse' }).stamps.length;
            dense += run({ seed, density: 'dense' }).stamps.length;
        }

        expect(dense).toBeGreaterThan(sparse);
    });

    it('terminates with no stamps when nothing is free', () => {
        const all = Array.from({ length: 100 }, (_, i) => keyAt(i % 10, Math.floor(i / 10)));

        expect(run({}, 10, 10, all).stamps).toEqual([]);
    });

    it('is deterministic and numbers stamps from zero', () => {
        const a = run({ seed: 4 });

        const b = run({ seed: 4 });

        expect(a.stamps).toEqual(b.stamps);
        expect(a.stamps[0]?.id).toBe('gen-0');
    });

    it('draws only from the biome pool', () => {
        const pool = new Set(BIOMES.snow.pool.map((e) => e.stamp));

        for (const s of run({ biome: 'snow', density: 'dense' }).stamps)
            expect(pool.has(s.asset)).toBe(true);
    });

    it('matches the engine blocked cells', () => {
        const d = run({ density: 'dense' });

        const own = new Set(d.stamps.flatMap(footprintOf));

        const engine = stampCells(d.stamps, {
            cols: COLS,
            rows: COLS,
            gridType: 'square',
        }).blocked;

        expect(engine).toEqual(own);
    });
});
