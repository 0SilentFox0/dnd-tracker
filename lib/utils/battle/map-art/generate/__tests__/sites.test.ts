import { describe, expect, it } from 'vitest';

import { BIOMES } from '../biomes';
import type { GenDraft } from '../draft';
import { floorCodes } from '../floor-codes';
import { generateOpenMap } from '../generate';
import { sitePass } from '../passes/site';
import { terrainPass } from '../passes/terrain';
import { waterRoadPass } from '../passes/water-road';
import { type HousePlan } from '../sites/house';
import { placeVillage } from '../sites/village';
import { draftOf, footprintOf, params, rngFor, sceneComponents } from './helpers';

import { MAP_ART_LIMITS } from '@/lib/constants/map-art/limits';
import { cellKey, parseCellKey } from '@/lib/utils/battle/grid/geometry';
import { UNIT } from '@/lib/utils/battle/grid/layout';
import { edgeCellsOf } from '@/lib/utils/battle/grid/obstacles/edge-keys';
import { decodeFloors } from '@/lib/utils/battle/map-art/floors';
import { roomPerimeter } from '@/lib/utils/battle/map-art/room';
import { stampCells } from '@/lib/utils/battle/map-art/stamps/cells';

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

    it('fits only the r=2 glade on a 5x5 map: a fire and props, no room for a 2x2 tent', () => {
        for (const seed of SEEDS) {
            const d = runSite({ seed }, 5, 5);

            expect(count(d, 'campfire'), `seed ${seed}`).toBe(1);
            expect(count(d, 'tent'), `seed ${seed}`).toBe(0);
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

const squareDims = (cols: number, rows: number) => ({ cols, rows, gridType: 'square' as const });

const runVillage = (over: Parameters<typeof params>[0] = {}, cols = 30, rows = 30) => {
    const p = params({ biome: 'meadow', site: 'village', road: true, ...over });

    const d = draftOf(cols, rows);

    const rnd = rngFor(p);

    const b = BIOMES[p.biome];

    terrainPass(d, p, b, rnd);
    waterRoadPass(d, p, b, rnd);

    return { d, plans: placeVillage(d, p, b, rnd) };
};

const rectOf = (h: HousePlan) => ({ a: { x: h.x0, y: h.y0 }, b: { x: h.x0 + h.w - 1, y: h.y0 + h.h - 1 } });

describe('village houses', () => {
    it('builds closed houses with exactly one door onto the road', () => {
        for (const seed of SEEDS) {
            const { d, plans } = runVillage({ seed });

            expect(plans.length, `seed ${seed}`).toBeGreaterThanOrEqual(1);
            expect(plans.length).toBeLessThanOrEqual(2);

            const wood = new Set(floorCodes('wood-planks'));

            for (const h of plans) {
                const { a, b } = rectOf(h);

                const { edges, cells } = roomPerimeter(squareDims(30, 30), a, b);

                expect(edges.every((e) => d.walls[e] !== undefined), `seed ${seed}`).toBe(true);

                const doors = edges.filter((e) => d.openings[e]);

                expect(doors, `seed ${seed}`).toEqual([h.door]);
                expect(d.openings[h.door].kind).toBe('door');

                const [c1, c2] = edgeCellsOf('square', h.door);

                const outside = [c1, c2].find((c) => c.x < a.x || c.x > b.x || c.y < a.y || c.y > b.y);

                expect(outside && d.road.has(cellKey(outside)), `seed ${seed}`).toBe(true);

                for (const c of cells) expect(wood.has(d.floor[c.y * 30 + c.x])).toBe(true);

                expect(h.x0).toBeGreaterThanOrEqual(1);
                expect(h.y0).toBeGreaterThanOrEqual(1);
                expect(h.x0 + h.w).toBeLessThanOrEqual(29);
                expect(h.y0 + h.h).toBeLessThanOrEqual(29);
            }

            if (plans.length === 2) {
                const [p1, p2] = plans;

                const apart =
                    p1.x0 + p1.w + 1 <= p2.x0 ||
                    p2.x0 + p2.w + 1 <= p1.x0 ||
                    p1.y0 + p1.h + 1 <= p2.y0 ||
                    p2.y0 + p2.h + 1 <= p1.y0;

                expect(apart, `seed ${seed}`).toBe(true);
            }
        }
    });

    it('keeps decor off the houses and the road, with rotated footprints intact', () => {
        for (const seed of SEEDS) {
            const { d, plans } = runVillage({ seed });

            const houseCells = new Set(
                plans.flatMap((h) => roomPerimeter(squareDims(30, 30), rectOf(h).a, rectOf(h).b).cells.map(cellKey))
            );

            const seen = new Set<string>();

            for (const s of d.stamps)
                for (const k of footprintOf(s)) {
                    expect(houseCells.has(k)).toBe(false);
                    expect(d.road.has(k)).toBe(false);
                    expect(seen.has(k)).toBe(false);
                    seen.add(k);
                }

            expect(d.stamps.filter((s) => s.asset === 'well').length).toBeLessThanOrEqual(1);
        }
    });

    it('lights houses and streets only at dusk and night', () => {
        for (const seed of [1, 2, 3, 4, 5]) {
            expect(runVillage({ seed, timeOfDay: 'day' }).d.lights).toEqual([]);

            const { d, plans } = runVillage({ seed, timeOfDay: 'night' });

            for (const h of plans)
                expect(
                    d.lights.some(
                        (l) =>
                            Math.abs(l.x - (h.x0 + h.w / 2) * UNIT) < 1e-6 &&
                            Math.abs(l.y - (h.y0 + h.h / 2) * UNIT) < 1e-6
                    ),
                    `seed ${seed}`
                ).toBe(true);

            expect(d.lights.length).toBeGreaterThanOrEqual(plans.length);

            const braziers = d.stamps.filter((s) => s.asset === 'brazier').length;

            expect(braziers).toBeGreaterThanOrEqual(2);
            expect(braziers).toBeLessThanOrEqual(6);
        }
    });

    it('works in snow too', () => {
        for (let seed = 1; seed <= 10; seed++) expect(runVillage({ biome: 'snow', seed }).plans.length, `seed ${seed}`).toBeGreaterThanOrEqual(1);
    });
});

describe('village in the full pipeline', () => {
    it('leaves one passable region and reachable doors', () => {
        for (const seed of SEEDS) {
            const dims = squareDims(30, 30);

            const scene = generateOpenMap(
                params({ biome: 'meadow', site: 'village', road: true, water: seed % 2 === 0, seed }),
                dims
            );

            expect(sceneComponents(scene, dims), `seed ${seed}`).toHaveLength(1);

            const blocked = stampCells(scene.stamps, dims).blocked;

            const chunks = decodeFloors(scene.floors);

            const has = (c: { x: number; y: number }) =>
                Boolean(chunks[`${Math.floor(c.x / 16)}:${Math.floor(c.y / 16)}`]?.[(c.y % 16) * 16 + (c.x % 16)]);

            for (const e of Object.keys(scene.openings))
                for (const c of edgeCellsOf('square', e)) {
                    expect(has(c)).toBe(true);
                    expect(blocked.has(cellKey(c))).toBe(false);
                }

            expect(Object.keys(scene.walls).length).toBeGreaterThan(0);
        }
    });

    it('survives tiny and thin maps', () => {
        for (const [c, r] of [[4, 4], [60, 4], [4, 60]]) {
            const dims = squareDims(c, r);

            const scene = generateOpenMap(params({ biome: 'meadow', site: 'village', road: true }), dims);

            expect(sceneComponents(scene, dims)).toHaveLength(1);
        }
    });

    it('stays fast and within limits on a dense 60x60 village', () => {
        const t0 = performance.now();

        const scene = generateOpenMap(
            params({ biome: 'snow', site: 'village', road: true, water: true, density: 'dense', timeOfDay: 'night', seed: 7 }),
            squareDims(60, 60)
        );

        expect(performance.now() - t0).toBeLessThan(1500);
        expect(scene.stamps.length).toBeLessThanOrEqual(MAP_ART_LIMITS.stamps);
        expect(scene.lights.length).toBeLessThanOrEqual(MAP_ART_LIMITS.lights);
    });

    it('is deterministic', () => {
        const p = params({ biome: 'meadow', site: 'village', road: true, seed: 11 });

        expect(generateOpenMap(p, squareDims(30, 30))).toEqual(generateOpenMap(p, squareDims(30, 30)));
    });
});

describe('camp survives connectivity', () => {
    it('keeps the campfire and at least two tents in a dense forest', () => {
        for (let seed = 1; seed <= 40; seed++) {
            const scene = generateOpenMap(
                params({ biome: 'forest', site: 'camp', density: 'dense', seed }),
                squareDims(24, 24)
            );

            expect(scene.stamps.some((s) => s.asset === 'campfire'), `fire ${seed}`).toBe(true);
            expect(scene.stamps.filter((s) => s.asset === 'tent').length, `tents ${seed}`).toBeGreaterThanOrEqual(2);
        }
    });

    it('keeps the campfire on long thin dense maps', () => {
        for (const [c, r] of [[60, 6], [6, 60]] as const)
            for (const seed of [3, 7, 8, 10, 19, 20, 37, 51]) {
                const scene = generateOpenMap(
                    params({ biome: 'forest', site: 'camp', density: 'dense', seed }),
                    squareDims(c, r)
                );

                expect(scene.stamps.some((s) => s.asset === 'campfire'), `${c}x${r} seed ${seed}`).toBe(true);
            }
    });
});
