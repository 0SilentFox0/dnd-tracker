import { describe, expect, it, vi } from 'vitest';

import { LEGACY_FLOOR_TO_MATERIAL } from '@/lib/constants/terrain/materials/battle';
import { deriveMechanics } from '@/lib/utils/battle/map-art/derive';
import { encodeFloors } from '@/lib/utils/battle/map-art/floors';
import { emptyScene } from '@/lib/utils/battle/map-art/scene';
import { CHUNK_CELLS } from '@/lib/utils/battle/map-storage/chunk-key';
import { battleCoverage } from '@/lib/utils/terrain/battle-coverage';
import { fromMapArtScene } from '@/lib/utils/terrain/convert/from-map-art';
import { cellCoverage, dominantMaterial } from '@/lib/utils/terrain/mask/coverage';
import { deriveTerrainMechanics } from '@/lib/utils/terrain/mechanics';
import type { MapArtScene } from '@/types/maps/battle-map';

vi.mock('@/lib/constants/map-art/stamps', () => {
    const defs: Record<string, unknown> = {
        box: { id: 'box', layer: 'object', cols: 1, rows: 1, blocks: { shape: 'rect', w: 1, h: 1 } },
        wall: { id: 'wall', layer: 'object', cols: 1, rows: 1, sight: true, blocks: { shape: 'rect', w: 1, h: 1 } },
    };

    return { stampDef: (id: string) => defs[id], isStampId: (id: string) => id in defs };
});

const GRASS = 2;

const LAVA = 51;

const WATER_DEEP = 83;

const MAP = { cols: 3, rows: 3, grid: 'square' as const };

function floorsOf(codes: number[]): MapArtScene['floors'] {
    const chunk = new Uint16Array(CHUNK_CELLS);

    codes.forEach((c, i) => {
        chunk[Math.floor(i / 3) * 16 + (i % 3)] = c;
    });

    return encodeFloors({ '0:0': chunk });
}

const sceneOf = (patch: Partial<MapArtScene>): MapArtScene => ({
    ...emptyScene(),
    hardEdges: true,
    ...patch,
});

describe('fromMapArtScene', () => {
    it('most common material becomes base, others get full-coverage masks', () => {
        const { scene, masks } = fromMapArtScene(
            sceneOf({ floors: floorsOf([GRASS, GRASS, GRASS, GRASS, GRASS, GRASS, LAVA, LAVA, GRASS]) }),
            MAP
        );

        expect(scene.base).toBe('grass');
        expect(scene.materials).toEqual(['lava']);

        const cov = cellCoverage(masks, 1, 3, 3, 16);

        expect([...cov]).toEqual([0, 0, 0, 0, 0, 0, 1, 1, 0]);
    });

    it('soft edges bleed outwards only, own cells stay full', () => {
        const { masks } = fromMapArtScene(
            sceneOf({
                hardEdges: false,
                floors: floorsOf([GRASS, GRASS, GRASS, GRASS, GRASS, GRASS, LAVA, GRASS, GRASS]),
            }),
            MAP
        );

        const cov = cellCoverage(masks, 1, 3, 3, 16);

        expect(cov[6]).toBe(1);
        expect(cov[7]).toBeGreaterThan(0);
        expect(cov[7]).toBeLessThan(0.5);
        expect(dominantMaterial(cov, 7, 1)).toBeNull();
    });

    it('copies walls, openings, lights and ambient', () => {
        const art = sceneOf({
            walls: { '1:1:e': 'stone', '2:1:e': 'stone' },
            openings: { '2:1:e': { kind: 'door', material: 'wood' } },
            lights: [{ id: 'l', x: 1, y: 2, radius: 3, color: '#fff', intensity: 1 }],
            ambient: { tint: '#112233', darkness: 0.4 },
        });

        const { scene } = fromMapArtScene(art, MAP);

        expect(scene.battle).toMatchObject({
            cols: 3,
            rows: 3,
            walls: art.walls,
            openings: art.openings,
            lights: art.lights,
            ambient: art.ambient,
        });
    });

    it('unknown floor code falls back to base without throwing', () => {
        const { scene } = fromMapArtScene(sceneOf({ floors: floorsOf([9999, 9999, GRASS]) }), MAP);

        expect(scene.base).toBe('grass');
        expect(scene.materials).toEqual([]);
    });

    it('keeps legacy blocked sprites visible as stamps', () => {
        const { scene } = fromMapArtScene(sceneOf({ blocked: { '1:2': 'boulder', '0:0': null } }), MAP);

        expect(scene.stamps).toEqual([{ t: 'legacy:boulder', v: 0, x: 24, y: 40, s: 1, r: 0 }]);
    });

    it('maps deep water to a blocking material', () => {
        expect(LEGACY_FLOOR_TO_MATERIAL[String(WATER_DEEP)]).toBe('deep-water');
    });

    it('derived mechanics match deriveMechanics on the legacy scene', () => {
        const art = sceneOf({
            floors: floorsOf([GRASS, GRASS, GRASS]),
            walls: { '1:1:e': 'stone', '2:1:e': 'stone', '4:1:s': 'stone' },
            openings: {
                '2:1:e': { kind: 'door', material: 'wood', locked: true, open: true },
                '4:1:s': { kind: 'portcullis', material: 'bars-iron' },
            },
            blocked: { '0:0': null },
            stamps: [
                { id: 's1', asset: 'box', x: 150, y: 150, rot: 0, scale: 1, flip: false, z: 0 },
                { id: 's2', asset: 'wall', x: 250, y: 250, rot: 0, scale: 1, flip: false, z: 0 },
            ],
        });

        const dims = { cols: 5, rows: 5, gridType: 'square' as const };

        const { scene, masks } = fromMapArtScene(art, { cols: 5, rows: 5, grid: 'square' });

        const derived = deriveTerrainMechanics({
            scene,
            coverage: cellCoverage(masks, scene.materials.length, 5, 5, 16),
        });

        const legacy = deriveMechanics(art, dims);

        expect(derived.walls).toEqual(legacy.walls);
        expect(derived.doors).toEqual(legacy.doors);
        expect(derived.bars).toEqual(legacy.bars);
        expect(derived.blocked).toEqual(legacy.blocked);
        expect(derived.sightBlocked).toEqual(legacy.sightBlocked);
    });
});

describe('fromMapArtScene on a hex grid', () => {
    it('keeps every cell at full coverage of its own material', () => {
        const hexMap = { cols: 3, rows: 3, grid: 'hex' as const };

        const codes = [GRASS, LAVA, GRASS, LAVA, GRASS, LAVA, GRASS, LAVA, WATER_DEEP];

        const { scene, masks } = fromMapArtScene(sceneOf({ floors: floorsOf(codes) }), hexMap);

        const cov = battleCoverage(masks, scene.materials.length, { cols: 3, rows: 3, gridType: 'hex' });

        const wanted = codes.map((c) => LEGACY_FLOOR_TO_MATERIAL[String(c)]);

        wanted.forEach((id, cell) => {
            const dom = dominantMaterial(cov, cell, scene.materials.length);

            expect(dom === null ? scene.base : scene.materials[dom]).toBe(id);

            if (dom !== null) expect(cov[cell * scene.materials.length + dom]).toBeGreaterThan(0.95);
        });
    });
});
