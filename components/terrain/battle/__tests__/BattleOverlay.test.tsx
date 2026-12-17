// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { BattleOverlay,mechanicsOf } from '../BattleOverlay';
import { CellOverridePanel } from '../CellOverridePanel';

import { battleCoverage } from '@/lib/utils/terrain/battle-coverage';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { deriveTerrainMechanics } from '@/lib/utils/terrain/mechanics';
import { emptyScene } from '@/lib/utils/terrain/scene';

afterEach(cleanup);

function setup() {
    const scene = emptyScene('battle', { w: 48, h: 16 }, 'color', 1, 'grass');

    scene.materials = ['deep-water', 'lava'];

    const masks = createMaskSet(48, 16, 1);

    for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) masks.data[0][(y * 48 + x) * 4] = 255;

        for (let x = 16; x < 32; x++) masks.data[0][(y * 48 + x) * 4 + 1] = 255;
    }

    return { scene, masks };
}

describe('BattleOverlay geometry', () => {
    it('draws walls, openings and lights even with grid and mechanics off', () => {
        const { scene, masks } = setup();

        if (!scene.battle) throw new Error('battle');

        scene.battle = {
            ...scene.battle,
            walls: { '0:0:e': 'stone' },
            openings: { '1:0:e': { kind: 'door', material: 'wood' } },
            lights: [{ id: 'l1', x: 8, y: 8, radius: 4, color: '#ffaa00', intensity: 1 }],
        };

        const { container } = render(
            <BattleOverlay scene={scene} masks={masks} grid="square" showGrid={false} showMechanics={false} />
        );

        expect(container.querySelector('[data-wall="0:0:e"]')).not.toBeNull();
        expect(container.querySelector('[data-opening="1:0:e"]')).not.toBeNull();
        expect(container.querySelector('[data-light="l1"]')).not.toBeNull();
    });
});

describe('BattleOverlay', () => {
    it('marks exactly the cells deriveTerrainMechanics reports', () => {
        const { scene, masks } = setup();

        const derived = deriveTerrainMechanics({
            scene,
            coverage: battleCoverage(masks, 2, { cols: 3, rows: 1 }),
        });

        const marks = mechanicsOf(scene, masks, 'square');

        expect(derived.blocked).toEqual(['0:0']);
        expect([...marks.keys()].sort()).toEqual(['0:0', '1:0']);
        expect(marks.get('0:0')).toEqual(['blocked']);
        expect(marks.get('1:0')).toEqual(['hazard']);

        const { container } = render(<BattleOverlay scene={scene} masks={masks} grid="square" showGrid={false} showMechanics />);

        expect([...container.querySelectorAll('[data-cell]')].map((e) => e.getAttribute('data-kind'))).toEqual([
            'blocked',
            'hazard',
        ]);
    });

    it('draws the grid on a hex map, one polygon per cell', () => {
        const { scene, masks } = setup();

        const { container } = render(
            <BattleOverlay scene={scene} masks={masks} grid="hex" showGrid showMechanics={false} />
        );

        expect(container.querySelectorAll('polygon')).toHaveLength(3);
    });

    it('draws no cells when grid and mechanics are off', () => {
        const { scene, masks } = setup();

        const { container } = render(
            <BattleOverlay scene={scene} masks={masks} grid="square" showGrid={false} showMechanics={false} />
        );

        expect(container.querySelectorAll('[data-cell]')).toHaveLength(0);
    });

    it('lets a cell override beat the masks in the preview', () => {
        const { scene, masks } = setup();

        scene.battle!.cellOverrides = { '0:0': 'none' };

        expect([...mechanicsOf(scene, masks, 'square').keys()]).toEqual(['1:0']);
    });
});

describe('CellOverridePanel', () => {
    it('reports none and from-masks choices', () => {
        const picked: unknown[] = [];

        const { getAllByRole } = render(<CellOverridePanel value={null} onChange={(v) => picked.push(v)} />);

        const buttons = getAllByRole('button');

        buttons[1].click();
        buttons[0].click();

        expect(picked).toEqual(['none', null]);
    });
});
