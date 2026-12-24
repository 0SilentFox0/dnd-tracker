import { describe, expect, it, vi } from 'vitest';

import { edgeKeyBetween } from '@/lib/utils/battle/grid/edge-keys';
import { difficultSet, impassableSet } from '@/lib/utils/battle/grid/geometry';
import { deriveTerrainMechanics } from '@/lib/utils/terrain/mechanics';
import { emptyScene } from '@/lib/utils/terrain/scene';
import type { TerrainCell } from '@/types/battle-grid';
import type { TerrainScene } from '@/types/terrain';

vi.mock('@/lib/constants/terrain', async (importActual) => {
    const actual = await importActual<typeof import('@/lib/constants/terrain')>();

    const extra = {
        fog: { id: 'fog', battle: { obscured: true, cover: 'half' } },
        lava: { id: 'lava', battle: { damage: { dice: '2d6', type: 'fire' }, difficult: true } },
    } as const;

    return {
        ...actual,
        STAMP_CATALOG: {
            ...actual.STAMP_CATALOG,
            color: Object.fromEntries(['mountain', 'tree', 'ruins', 'flower'].map((t) => [t, { variants: ['a'], baseScale: 0.4, footprint: 0.5 }])),
        },
        getMaterial: (id: string) =>
            (extra as unknown as Record<string, never>)[id] ?? actual.getMaterial(id),
    };
});

const COLS = 2;

function sceneOf(materials: string[], base = 'grass'): TerrainScene {
    const s = emptyScene('battle', { w: COLS * 16, h: 16 }, 'color', 1, base);

    s.materials = materials;

    return s;
}

function cov(count: number, values: number[][]): Float32Array {
    const out = new Float32Array(COLS * count);

    values.forEach((row, cell) =>
        row.forEach((v, m) => {
            out[cell * count + m] = v;
        })
    );

    return out;
}

describe('deriveTerrainMechanics', () => {
    it('51% deep water blocks, exactly 50% falls back to base', () => {
        const r = deriveTerrainMechanics({
            scene: sceneOf(['deep-water']),
            coverage: cov(1, [[0.51], [0.5]]),
        });

        expect(r.blocked).toEqual(['0:0']);
        expect(r.terrain).toEqual({});
    });

    it('override none beats the mask, override stone beats grass', () => {
        const scene = sceneOf(['deep-water']);

        scene.battle!.cellOverrides = { '0:0': 'none', '1:0': 'stone' };

        const r = deriveTerrainMechanics({
            scene,
            coverage: cov(1, [[1], [1]]),
        });

        expect(r.blocked).toEqual([]);
        expect(r.terrain).toEqual({});
    });

    it('override stone over a flagged cell clears its flags', () => {
        const scene = sceneOf(['water']);

        scene.battle!.cellOverrides = { '0:0': 'stone' };

        const r = deriveTerrainMechanics({ scene, coverage: cov(1, [[1], [1]]) });

        expect(Object.keys(r.terrain)).toEqual(['1:0']);
    });

    it('difficult material lands in difficultSet with origin art', () => {
        const r = deriveTerrainMechanics({
            scene: sceneOf(['water']),
            coverage: cov(1, [[1], [0]]),
        });

        expect(r.terrain['0:0']).toEqual({
            kind: 'difficult',
            difficult: true,
            origin: 'art',
        });
        expect([...difficultSet({ terrain: r.terrain })]).toEqual(['0:0']);
    });

    it('damage becomes a hazard, obscured/cover only becomes a feature', () => {
        const r = deriveTerrainMechanics({
            scene: sceneOf(['lava', 'fog']),
            coverage: cov(2, [[1, 0], [0, 1]]),
        });

        expect(r.terrain['0:0']).toMatchObject({ kind: 'hazard', difficult: true });
        expect(r.terrain['1:0']).toEqual({
            kind: 'feature',
            obscured: true,
            cover: 'half',
            origin: 'art',
        });
        expect([...impassableSet({ terrain: r.terrain })]).toEqual([]);
    });

    it('keeps manual cells and drops stale art cells', () => {
        const manual: TerrainCell = { kind: 'barrier' };

        const r = deriveTerrainMechanics({
            scene: sceneOf([]),
            coverage: new Float32Array(0),
            prevTerrain: {
                '0:0': manual,
                '1:0': { kind: 'difficult', difficult: true, origin: 'art' },
            },
        });

        expect(r.terrain).toEqual({ '0:0': manual });
    });

    it('carries scene walls and merges blocked', () => {
        const scene = sceneOf(['deep-water']);

        scene.battle!.walls = {
            [edgeKeyBetween('square', { x: 0, y: 0 }, { x: 1, y: 0 })!]: 'stone',
        };

        const r = deriveTerrainMechanics({ scene, coverage: cov(1, [[0], [1]]) });

        expect(r.walls.length).toBe(1);
        expect(r.blocked).toEqual(['1:0']);
    });

    it('blocking stamps feed blocked and sightBlocked by footprint', () => {
        const scene = sceneOf([]);

        scene.stamps = [
            { t: 'mountain', v: 0, x: 24, y: 8, s: 0.1, r: 0 },
            { t: 'flower', v: 0, x: 8, y: 8, s: 1, r: 0 },
        ];

        const r = deriveTerrainMechanics({ scene, coverage: new Float32Array(0) });

        expect(r.blocked).toEqual(['1:0']);
        expect(r.sightBlocked).toEqual(['1:0']);
    });

    it('ruins block movement only and trees are cover only', () => {
        const scene = sceneOf([]);

        scene.stamps = [
            { t: 'ruins', v: 0, x: 8, y: 8, s: 0.1, r: 0 },
            { t: 'tree', v: 0, x: 24, y: 8, s: 0.1, r: 0 },
        ];

        const r = deriveTerrainMechanics({ scene, coverage: new Float32Array(0) });

        expect(r.blocked).toEqual(['0:0']);
        expect(r.sightBlocked).toEqual([]);
    });

    it('a large stamp covers neighbouring cells', () => {
        const scene = sceneOf([]);

        scene.stamps = [{ t: 'mountain', v: 0, x: 16, y: 8, s: 0.5, r: 0 }];

        expect(deriveTerrainMechanics({ scene, coverage: new Float32Array(0) }).blocked).toEqual(['0:0', '1:0']);
    });

    it('a stamp blocks as many cells as it is drawn over: its size follows the long side of the map', () => {
        const scene = emptyScene('battle', { w: 160, h: 160 }, 'color', 1, 'grass');

        // half of the long side at the base scale: 5 cells wide
        scene.stamps = [{ t: 'mountain', v: 0, x: 72, y: 72, s: 0.4, r: 0 }];

        const { blocked } = deriveTerrainMechanics({ scene, coverage: new Float32Array(0) });

        const row = blocked.filter((k) => k.endsWith(':4'));

        expect(row).toEqual(['2:4', '3:4', '4:4', '5:4', '6:4']);
    });

    it("cell overrides unblock stamped cells ('none' and a plain material)", () => {
        const scene = sceneOf([]);

        scene.stamps = [{ t: 'mountain', v: 0, x: 16, y: 8, s: 0.5, r: 0 }];

        scene.battle!.cellOverrides = { '0:0': 'none', '1:0': 'grass' };

        const r = deriveTerrainMechanics({ scene, coverage: new Float32Array(0) });

        expect(r.blocked).toEqual([]);
        expect(r.sightBlocked).toEqual([]);
    });

    it('a large stamp on a hex grid blocks neighbouring hexes by footprint', () => {
        const scene = sceneOf([]);

        scene.size = { w: 200, h: 100 };

        scene.battle = { ...scene.battle!, cols: 4, rows: 2 };

        scene.stamps = [{ t: 'mountain', v: 0, x: 100, y: 40, s: 1, r: 0 }];

        const r = deriveTerrainMechanics({ scene, coverage: new Float32Array(0), grid: 'hex' });

        expect(r.blocked.length).toBeGreaterThan(1);
    });

    it('keeps hex walls when the grid is hex', () => {
        const scene = sceneOf([]);

        const key = edgeKeyBetween('hex', { x: 0, y: 0 }, { x: 1, y: 0 })!;

        scene.battle!.walls = { [key]: 'stone' };

        const r = deriveTerrainMechanics({ scene, coverage: new Float32Array(0), grid: 'hex' });

        expect(r.walls).toEqual([key]);
    });
});
