import { describe, expect, it } from 'vitest';

import { terrainSceneSchema } from '@/lib/schemas/maps/terrain';
import { battleCoverage } from '@/lib/utils/terrain/battle-coverage';
import { fitBattleScene } from '@/lib/utils/terrain/convert/fit-size';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { emptyScene } from '@/lib/utils/terrain/scene';

type Grid = 'square' | 'hex';

/** 4×4 cells, lava over the cell 1:1. */
function painted(grid: Grid) {
    const scene = emptyScene('battle', { w: 64, h: 64 }, 'color', 1, 'grass');

    scene.materials = ['lava'];
    scene.masks = ['https://cdn/m.png'];

    const masks = createMaskSet(64, 64, 1);

    if (grid === 'square')
        for (let y = 16; y < 32; y++) for (let x = 16; x < 32; x++) masks.data[0][(y * 64 + x) * 4] = 255;
    else masks.data[0].fill(255);

    const { battle } = scene;

    if (!battle) throw new Error('battle scene expected');

    battle.walls = { '0:0:e': 'stone', '2:3:e': 'stone' };
    battle.openings = { '2:3:e': { kind: 'door', material: 'wood' } };
    battle.lights = [
        { id: 'a', x: 50, y: 50, radius: 300, color: '#ffffff', intensity: 1 },
        { id: 'b', x: 350, y: 350, radius: 300, color: '#ffffff', intensity: 1 },
    ];
    battle.cellOverrides = { '0:1': 'obstacle', '3:3': 'none' };
    scene.stamps = [
        { t: 'boulder', v: 0, x: 8, y: 8, s: 0.4, r: 0 },
        { t: 'legacy:crate', v: 0, x: 60, y: 60, s: 1, r: 0 },
    ];

    return { scene, masks };
}

const lavaAt = ({ masks }: ReturnType<typeof painted>, cols: number, rows: number, gridType: Grid) => {
    const cov = battleCoverage(masks, 1, { cols, rows, gridType });

    return Array.from({ length: cols * rows }, (_, i) => i).filter((i) => cov[i] > 0.5).map((i) => `${i % cols}:${Math.floor(i / cols)}`);
};

describe('fitBattleScene', () => {
    it('leaves a scene of the same size as it is', () => {
        const { scene, masks } = painted('square');

        const out = fitBattleScene({ scene, masks }, { cols: 4, rows: 4, grid: 'square' });

        expect(out).toEqual({ scene, masks, resized: false });
        expect(out.scene).toBe(scene);
    });

    it('a larger map keeps the painting in its cells', () => {
        const out = fitBattleScene(painted('square'), { cols: 8, rows: 5, grid: 'square' });

        expect(out.resized).toBe(true);
        expect(out.scene.size).toEqual({ w: 128, h: 80 });
        expect(out.scene.battle).toMatchObject({ cols: 8, rows: 5 });
        expect(lavaAt(out, 8, 5, 'square')).toEqual(['1:1']);
        expect(out.scene.battle?.lights).toHaveLength(2);
        expect(out.scene.masks).toEqual([]);
        expect(() => terrainSceneSchema.parse(out.scene)).not.toThrow();
    });

    it('a smaller map drops what is outside', () => {
        const { scene } = fitBattleScene(painted('square'), { cols: 3, rows: 3, grid: 'square' });

        expect(Object.keys(scene.battle?.walls ?? {})).toEqual(['0:0:e']);
        expect(scene.battle?.openings).toEqual({});
        expect(scene.battle?.lights.map((l) => l.id)).toEqual(['a']);
        expect(scene.battle?.cellOverrides).toEqual({ '0:1': 'obstacle' });
        expect(scene.stamps.map((s) => s.t)).toEqual(['boulder']);
    });

    it('a smaller map keeps the stamps whose picture has its middle inside, wherever they stand', () => {
        const opened = painted('square');

        const boulder = (y: number) => ({ t: 'boulder', v: 0, x: 40, y, s: 2, r: 0 });

        opened.scene.stamps = [boulder(50), boulder(60)];

        expect(fitBattleScene(opened, { cols: 3, rows: 3, grid: 'square' }).scene.stamps.map((s) => s.y)).toEqual([50]);
    });

    it('stamps keep their drawn size: catalog ones are sized by the long side, legacy ones by the cell', () => {
        const { scene } = fitBattleScene(painted('square'), { cols: 8, rows: 4, grid: 'square' });

        expect(scene.stamps.map((s) => s.s)).toEqual([0.2, 1]);
    });

    it('keeps the cells of a hex map covered', () => {
        const out = fitBattleScene(painted('hex'), { cols: 6, rows: 4, grid: 'hex' });

        const covered = lavaAt(out, 6, 4, 'hex');

        expect(covered).toEqual(expect.arrayContaining(['0:0', '1:0', '2:2', '3:3']));
        expect(covered).not.toContain('5:0');
        expect(covered).not.toContain('5:3');
    });
});
