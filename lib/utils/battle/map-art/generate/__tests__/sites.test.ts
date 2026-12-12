import { describe, expect, it } from 'vitest';

import { BIOMES } from '../biomes';
import type { GenDraft } from '../draft';
import { floorCodes } from '../floor-codes';
import { generateOpenMap } from '../generate';
import { sitePass } from '../passes/site';
import { terrainPass } from '../passes/terrain';
import { waterRoadPass } from '../passes/water-road';
import { draftOf, footprintOf, params, rngFor } from './helpers';

import { cellKey, parseCellKey } from '@/lib/utils/battle/grid/geometry';

const runSite = (over: Parameters<typeof params>[0] = {}, cols = 24, rows = 24): GenDraft => {
    const p = params({ site: 'camp', ...over });

    const d = draftOf(cols, rows);

    const rnd = rngFor(p);

    const b = BIOMES[p.biome];

    terrainPass(d, p, b, rnd);
    waterRoadPass(d, p, b, rnd);
    sitePass(d, p, b, rnd);

    return d;
};

const count = (d: GenDraft, asset: string) => d.stamps.filter((s) => s.asset === asset).length;

const SEEDS = Array.from({ length: 30 }, (_, i) => i + 1);

describe('camp', () => {
    it('places a campfire, 2-4 tents and props on a cleared glade', () => {
        for (const seed of SEEDS) {
            const d = runSite({ seed });

            expect(count(d, 'campfire'), `seed ${seed}`).toBe(1);
            expect(count(d, 'tent'), `seed ${seed}`).toBeGreaterThanOrEqual(2);
            expect(count(d, 'tent'), `seed ${seed}`).toBeLessThanOrEqual(4);
            expect(count(d, 'crate') + count(d, 'barrel'), `seed ${seed}`).toBeGreaterThanOrEqual(1);
            expect(new Set(d.stamps.map((s) => s.id)).size).toBe(d.stamps.length);
            expect(d.stamps.every((s) => s.id.startsWith('site-'))).toBe(true);

            for (const s of d.stamps) for (const k of footprintOf(s)) expect(d.keepClear.has(k)).toBe(true);
        }
    });

    it('repaints the glade centre with the biome clearing family', () => {
        const d = runSite({ seed: 3 });

        const fire = d.stamps.find((s) => s.asset === 'campfire');

        if (!fire) throw new Error('no campfire');

        const { x, y } = parseCellKey(footprintOf(fire)[0]);

        expect(floorCodes(BIOMES.forest.clearing)).toContain(d.floor[y * d.cols + x]);
    });

    it('never overlaps water or the road', () => {
        const water = new Set([
            ...floorCodes(BIOMES.forest.water.deep),
            ...floorCodes(BIOMES.forest.water.shallow),
        ]);

        for (const seed of SEEDS) {
            const d = runSite({ seed, water: true, road: true });

            for (const s of d.stamps)
                for (const k of footprintOf(s)) {
                    const { x, y } = parseCellKey(k);

                    expect(water.has(d.floor[y * d.cols + x]), `seed ${seed}`).toBe(false);
                    expect(d.road.has(k), `seed ${seed}`).toBe(false);
                }
        }
    });

    it('adds braziers only at dusk and night', () => {
        for (const seed of [1, 2, 3, 4, 5]) {
            expect(count(runSite({ seed, timeOfDay: 'day' }), 'brazier')).toBe(0);

            for (const timeOfDay of ['dusk', 'night'] as const) {
                const n = count(runSite({ seed, timeOfDay }), 'brazier');

                expect(n).toBeGreaterThanOrEqual(1);
                expect(n).toBeLessThanOrEqual(2);
            }
        }
    });

    it('skips a camp that does not fit and stays in bounds', () => {
        expect(runSite({}, 4, 4).stamps).toEqual([]);

        for (const s of runSite({}, 5, 5).stamps)
            for (const k of footprintOf(s)) {
                const { x, y } = parseCellKey(k);

                expect(x >= 0 && y >= 0 && x < 5 && y < 5).toBe(true);
            }
    });

    it('does nothing for site none', () => {
        const d = runSite({ site: 'none', seed: 4 });

        expect(d.stamps).toEqual([]);
        expect(d.keepClear.size).toBe(0);
    });

    it('is deterministic', () => {
        expect(runSite({ seed: 8 }).stamps).toEqual(runSite({ seed: 8 }).stamps);
    });

    it('keeps scatter out of the glade in the full pipeline', () => {
        for (const seed of [1, 2, 3, 4, 5, 6]) {
            const p = params({ site: 'camp', seed, density: 'dense' });

            const scene = generateOpenMap(p, { cols: 24, rows: 24, gridType: 'square' });

            const fire = scene.stamps.find((s) => s.asset === 'campfire');

            if (!fire) throw new Error(`no campfire for seed ${seed}`);

            const c = parseCellKey(footprintOf(fire)[0]);

            const glade = new Set<string>();

            for (let dy = -2; dy <= 2; dy++)
                for (let dx = -2; dx <= 2; dx++)
                    if (dx * dx + dy * dy <= 6.25) glade.add(cellKey({ x: c.x + dx, y: c.y + dy }));

            for (const s of scene.stamps.filter((x) => x.id.startsWith('gen-')))
                for (const k of footprintOf(s)) expect(glade.has(k), `seed ${seed}`).toBe(false);

        }
    });
});
