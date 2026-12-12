import { describe, expect, it } from 'vitest';

import { createDraft } from '../draft';
import { generateOpenMap } from '../generate';
import { passableComponents } from '../passes/connectivity';
import type { GenBiome, GenDensity } from '../types';
import { params } from './helpers';

import { MAP_ART_LIMITS } from '@/lib/constants/map-art/limits';
import { isFloorCode } from '@/lib/constants/map-art/materials';
import { isStampId } from '@/lib/constants/map-art/stamps';
import { decodeFloors } from '@/lib/utils/battle/map-art/floors';
import { clipScene } from '@/lib/utils/battle/map-art/scene';
import { stampCells } from '@/lib/utils/battle/map-art/stamp-cells';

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
    expect(JSON.stringify(scene).length).toBeLessThan(MAP_ART_LIMITS.bodyBytes);

    for (const s of scene.stamps) {
        expect(isStampId(s.asset)).toBe(true);
        expect(Number.isFinite(s.x) && Number.isFinite(s.y)).toBe(true);
    }

    for (const chunk of Object.values(decodeFloors(scene.floors)))
        for (const code of chunk) if (code) expect(isFloorCode(code)).toBe(true);

    expect(new Set(scene.stamps.map((s) => s.z)).size).toBe(scene.stamps.length);

    const blocked = stampCells(scene.stamps, d).blocked;

    expect(passableComponents(createDraft(d), blocked)).toHaveLength(1);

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
});
