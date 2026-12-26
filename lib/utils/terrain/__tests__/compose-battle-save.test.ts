import { describe, expect, it } from 'vitest';

import { BODY_LIMITS } from '@/lib/constants/platform/body-limits';
import { type BattleMapSaveInput, battleMapSaveSchema } from '@/lib/schemas/maps/battle-maps';
import { terrainSaveSchema } from '@/lib/schemas/maps/terrain';
import { cellCenter } from '@/lib/utils/battle/grid/layout';
import { buildBattleTerrainSave, terrainSaveBase } from '@/lib/utils/terrain/compose-battle-save';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { emptyScene } from '@/lib/utils/terrain/scene';

describe('buildBattleTerrainSave', () => {
    it('leaves the old picture where it lies: only the bake replaces it and its scale', () => {
        const scene = emptyScene('battle', { w: 32, h: 32 }, 'color', 1, 'grass');

        const save = {
            name: 'M',
            expectedVersion: 1,
            walls: [],
            bars: [],
            map: {
                cols: 2,
                rows: 2,
                background: 'https://cdn/photo.webp',
                gridOffset: { x: 0.3, y: 0.2 },
                backgroundCols: 7.5,
                backgroundRows: 4.5,
                opacity: 1,
            },
        } as unknown as BattleMapSaveInput;

        const { map } = buildBattleTerrainSave({ save, scene, masks: createMaskSet(32, 32, 1) });

        expect(map).toMatchObject({
            background: 'https://cdn/photo.webp',
            gridOffset: { x: 0.3, y: 0.2 },
            backgroundCols: 7.5,
            backgroundRows: 4.5,
        });
    });
});

describe('a painted map at its largest', () => {
    const DOORS = 500;

    it.each([
        [60, 40],
        [100, 100],
        [128, 128],
    ])('%ix%i: every cell with a rule, walls, doors and lamps pass the save and fit the request', (cols, rows) => {
        const cells = Array.from({ length: cols * rows }, (_, i) => ({ x: i % cols, y: Math.floor(i / cols) }));

        const edges = cells.filter(({ x, y }) => x < cols - 1 && (x + y) % 2 === 0).map(({ x, y }) => `${x}:${y}:e`);

        const scene = emptyScene('battle', { w: cols * 16, h: rows * 16 }, 'color', 1, 'lava');

        if (!scene.battle) throw new Error('no battle');

        scene.battle.cellOverrides = Object.fromEntries(cells.map(({ x, y }) => [`${x}:${y}`, 'lava']));
        scene.battle.walls = Object.fromEntries(edges.map((edge) => [edge, 'stone']));
        scene.battle.openings = Object.fromEntries(
            edges.slice(0, DOORS).map((edge) => [edge, { kind: 'door', material: 'wood' }])
        );
        scene.battle.lights = Array.from({ length: 64 }, (_, i) => ({
            id: crypto.randomUUID(),
            ...cellCenter({ x: cols - 1 - (i % 32), y: rows - 1 - (i >> 5) }),
            radius: 400,
            color: '#ffb347',
            intensity: 0.8,
        }));

        const base = { name: 'M', expectedVersion: 1, walls: [], bars: [], map: { cols, rows, background: null, opacity: 1 } };

        const save = buildBattleTerrainSave({ save: base, scene, masks: createMaskSet(cols * 16, rows * 16, 1) });

        const body = { scene, expectedSceneVersion: 0, save };

        expect(terrainSaveSchema.extend({ save: battleMapSaveSchema }).safeParse(body).error).toBeUndefined();
        expect(Object.keys(save.map.terrain ?? {})).toHaveLength(cols * rows);
        expect(Object.keys(save.map.doors ?? {})).toHaveLength(DOORS);
        expect(save.map.lights).toHaveLength(64);
        expect(JSON.stringify(body).length).toBeLessThan(BODY_LIMITS.battleTerrain);
    });
});

describe('terrainSaveBase', () => {
    const scene = emptyScene('battle', { w: 32, h: 32 }, 'color', 1, 'grass');

    const fresh = (cols = 2) =>
        ({ name: 'M', expectedVersion: 7, walls: [], bars: [], map: { cols, rows: 2 } }) as unknown as BattleMapSaveInput;

    const base = (own: boolean, overwrite: boolean, cols?: number) =>
        terrainSaveBase({ fresh: fresh(cols), scene, opened: { version: 5, own }, overwrite });

    it('a map without its own terrain expects the version it was opened with', () => {
        expect(base(false, false).expectedVersion).toBe(5);
    });

    it('a map with terrain takes the fresh version: the scene has a version of its own', () => {
        expect(base(true, false)).toEqual(fresh());
    });

    it('a size changed elsewhere is a conflict', () => {
        expect(base(true, false, 9).expectedVersion).toBe(5);
    });

    it('overwriting takes the fresh version and the size of the scene', () => {
        expect(base(false, true)).toEqual(fresh());
        expect(base(true, true, 9)).toEqual(fresh());
    });
});
