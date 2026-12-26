import { describe, expect, it } from 'vitest';

import { floorCodes } from '../floor-codes';
import { generateOpenMap } from '../generate';
import type { GenBiome, GenDensity, GenSite, GenTimeOfDay } from '../types';
import { footprintOf, params, sceneComponents } from './helpers';

import { MAP_ART_LIMITS } from '@/lib/constants/map-art/limits';
import { isFloorCode } from '@/lib/constants/map-art/materials';
import { isStampId } from '@/lib/constants/map-art/stamps';
import { BODY_LIMITS } from '@/lib/constants/platform/body-limits';
import { edgeCellsOf, edgeOnGrid } from '@/lib/utils/battle/grid/obstacles/edge-keys';
import { decodeFloors } from '@/lib/utils/battle/map-art/floors';
import { clipScene } from '@/lib/utils/battle/map-art/scene';

const dims = (cols: number, rows: number) => ({
    cols,
    rows,
    gridType: 'square' as const,
});

const BIOMES: GenBiome[] = ['forest', 'meadow', 'swamp', 'snow'];

const DENSITIES: GenDensity[] = ['sparse', 'normal', 'dense'];

function assertValid(over: Parameters<typeof params>[0], d: ReturnType<typeof dims>) {
    const scene = generateOpenMap(params(over), d);

    expect(clipScene(scene, d)).toBe(scene);
    expect(scene.stamps.length).toBeLessThanOrEqual(MAP_ART_LIMITS.stamps);
    expect(scene.lights.length).toBeLessThanOrEqual(MAP_ART_LIMITS.lights);
    expect(JSON.stringify(scene).length).toBeLessThan(BODY_LIMITS.battleMap);

    for (const s of scene.stamps) {
        expect(isStampId(s.asset)).toBe(true);
        expect(Number.isFinite(s.x) && Number.isFinite(s.y)).toBe(true);
    }

    for (const chunk of Object.values(decodeFloors(scene.floors)))
        for (const code of chunk) if (code) expect(isFloorCode(code)).toBe(true);

    expect(new Set(scene.stamps.map((s) => s.z)).size).toBe(scene.stamps.length);

    const seen = new Set<string>();

    for (const st of scene.stamps)
        for (const k of footprintOf(st)) {
            const [x, y] = k.split(':').map(Number);

            expect(x >= 0 && y >= 0 && x < d.cols && y < d.rows, `${st.id} leaves the map`).toBe(true);
            expect(seen.has(k), `${st.id} overlaps`).toBe(false);
            seen.add(k);
        }

    for (const k of Object.keys(scene.walls)) {
        expect(edgeOnGrid('square', k)).toBe(true);

        for (const c of edgeCellsOf('square', k))
            expect(c.x >= 0 && c.y >= 0 && c.x < d.cols && c.y < d.rows, `wall ${k}`).toBe(true);
    }

    for (const k of Object.keys(scene.openings)) expect(k in scene.walls).toBe(true);

    expect(sceneComponents(scene, d)).toHaveLength(1);

    return scene;
}

describe('generateOpenMap', () => {
    it('is deterministic for every biome', () => {
        for (const biome of BIOMES) {
            const p = params({ biome, seed: 9, water: true, road: true });

            expect(generateOpenMap(p, dims(24, 24))).toEqual(
                generateOpenMap(p, dims(24, 24))
            );
        }
    });

    it('differs between seeds', () => {
        const a = generateOpenMap(params({ seed: 1 }), dims(24, 24));

        const b = generateOpenMap(params({ seed: 2 }), dims(24, 24));

        expect(a).not.toEqual(b);
    });

    it('stays valid, connected and within limits across the parameter sweep', () => {
        for (const biome of BIOMES)
            for (const density of DENSITIES)
                for (const [water, road] of [[false, false], [true, false], [false, true], [true, true]])
                    for (let seed = 1; seed <= 6; seed++)
                        assertValid({ biome, density, water, road, seed }, dims(24, 24));
    });

    it('lights dusk and night scenes', () => {
        expect(
            generateOpenMap(params({ timeOfDay: 'night' }), dims(20, 20)).ambient.darkness
        ).toBe(0.75);
    });

    it('normalises seeds with >>> 0', () => {
        const at = (seed: number) => generateOpenMap(params({ seed, water: true, road: true }), dims(20, 20));

        expect(at(1.5)).toEqual(at(1));
        expect(at(Number.NaN)).toEqual(at(0));
        expect(at(-1)).toEqual(at(4294967295));
    });

    it('survives extreme seeds', () => {
        for (const seed of [0, 4294967295, -1, 1.5, Number.NaN])
            assertValid({ seed, water: true, road: true }, dims(20, 20));
    });

    it('handles tiny and thin maps', () => {
        for (const [c, r] of [[4, 4], [60, 4], [4, 60]])
            for (const biome of BIOMES)
                assertValid({ biome, density: 'dense', water: true, road: true }, dims(c, r));
    });

    it('keeps a dense 60x60 map under the limits and quick', () => {
        const t0 = performance.now();

        const scene = assertValid(
            { density: 'dense', water: true, road: true, seed: 5 },
            dims(60, 60)
        );

        expect(performance.now() - t0).toBeLessThan(1000);
        expect(scene.stamps.length).toBeGreaterThan(100);
    });

    it('rejects invalid params', () => {
        expect(() =>
            generateOpenMap(params(), { cols: 20, rows: 20, gridType: 'hex' })
        ).toThrow('invalid gen params');
    });

    it('rejects a village in a forest', () => {
        expect(() =>
            generateOpenMap(params({ biome: 'forest', site: 'village', road: true }), dims(20, 20))
        ).toThrow('invalid gen params');
    });
});

const SITES: [GenBiome, GenSite][] = [
    ['forest', 'camp'],
    ['meadow', 'camp'],
    ['meadow', 'village'],
    ['swamp', 'camp'],
    ['snow', 'camp'],
    ['snow', 'village'],
];

const TIMES: GenTimeOfDay[] = ['day', 'dusk', 'night'];

describe('generateOpenMap with sites', () => {
    it.each(SITES)('%s/%s stays valid, connected and within limits', (biome, site) => {
        for (const density of DENSITIES)
            for (const timeOfDay of TIMES)
                for (let seed = 1; seed <= 5; seed++) {
                    const scene = assertValid(
                        { biome, site, density, timeOfDay, seed, road: site === 'village', water: seed % 2 === 1 },
                        dims(24, 24)
                    );

                    if (site === 'camp')
                        expect(scene.stamps.some((s) => s.asset === 'campfire')).toBe(true);
                    else {
                        expect(Object.keys(scene.walls).length).toBeGreaterThan(0);
                        expect(
                            Object.values(scene.openings).some((o) => o.kind === 'door')
                        ).toBe(true);
                    }
                }
    });
});

describe('village structure', () => {
    const plank = new Set(floorCodes('wood-planks'));

    for (const biome of ['meadow', 'snow'] as const)
        it(`${biome} village at a fixed seed has walled houses with doors, planks and one region`, () => {
            const over = { biome, site: 'village', road: true, seed: 11 } as const;

            const scene = generateOpenMap(params(over), dims(24, 24));

            expect(generateOpenMap(params(over), dims(24, 24))).toEqual(scene);

            const walls = Object.keys(scene.walls);

            const doors = Object.entries(scene.openings).filter(([, o]) => o.kind === 'door');

            expect(walls.length).toBeGreaterThanOrEqual(12);
            expect(doors.length).toBeGreaterThanOrEqual(2);

            for (const [edge] of doors) expect(scene.walls[edge]).toBeDefined();

            const planks = Object.values(decodeFloors(scene.floors)).reduce(
                (n, chunk) => n + chunk.filter((c) => plank.has(c)).length,
                0
            );

            expect(planks).toBeGreaterThanOrEqual(16);
            expect(sceneComponents(scene, dims(24, 24))).toHaveLength(1);
        });
});
