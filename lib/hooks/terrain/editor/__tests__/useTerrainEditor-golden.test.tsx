// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useTerrainEditor } from '../useTerrainEditor';

import type { MaskEdit, TerrainToolDef } from '@/lib/hooks/terrain/editor/types';
import { digestOf } from '@/lib/utils/canvas/__tests__/trace';
import { mulberry32 } from '@/lib/utils/common/rng';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { emptyScene } from '@/lib/utils/terrain/scene';
import type { TerrainMode, TerrainScene } from '@/types/maps/terrain';

const MATERIALS = ['dirt', 'stone', 'water', 'snow', 'swamp', 'tundra', 'deep-water', 'grass'];

/** A mode tool: paints masks through the api on drag and moves a label on release. */
function modeTool(log: unknown[]): TerrainToolDef {
    let edit: MaskEdit | null = null;

    let start: Partial<TerrainScene> = {};

    return {
        id: 'mode',
        icon: () => null,
        hotkey: 'M',
        labelKey: 'x',
        group: 'terrain',
        onPointer(phase, p, api) {
            log.push([phase, p, api.tool]);

            if (phase === 'down') {
                edit = api.beginMaskEdit();
                start = { labels: api.scene.labels };
            }

            const index = phase === 'down' ? api.ensureMaterial('snow') : 0;

            const x = Math.round(p.x / 2);

            edit?.write({ x0: x - 4, y0: 3, x1: x + 4, y1: 9 }, (set) => {
                for (let i = x - 4; i < x + 4; i++) set.data[0][(5 * set.w + i) * 4 + (index & 3)] = 200;

                return phase === 'move' ? null : { x0: x - 4, y0: 5, x1: x + 4, y1: 6 };
            }, phase === 'move' ? [1] : undefined);

            api.updateScene({ labels: [...api.scene.labels, { text: phase, x: p.x, y: p.y, size: 9 }] }, { undoable: false });

            if (phase !== 'up') return;

            edit?.commit();
            edit?.commit();
            api.updateScene({ labels: api.scene.labels }, { before: start });
        },
        onHover: (p) => log.push(['hover', p]),
    };
}

function setup(mode: TerrainMode, style: 'color' | 'ink') {
    const log: unknown[] = [];

    const scene = { ...emptyScene(mode, { w: 400, h: 300 }, style, 7, 'grass') };

    const masks = createMaskSet(200, 150, 1);

    const { result } = renderHook(() =>
        useTerrainEditor({
            scene,
            masks,
            mode,
            extraTools: [modeTool(log)],
            onMasksChanged: (rect, touched) => log.push(['masks', rect, touched]),
        })
    );

    const state = () => {
        const e = result.current;

        const out = {
            masks: masks.data.map(digestOf),
            materials: e.sceneDraft.materials.join(),
            stamps: e.sceneDraft.stamps.length,
            scene: digestOf(e.sceneDraft),
            same: e.api.scene === e.sceneDraft,
            dirtyMasks: [...e.dirtyMasks],
            flags: [e.dirty, e.canUndo, e.canRedo],
            revision: e.revision(),
            tool: [e.tool, e.material, e.materialErase, e.stampType, e.brush],
            log: [log.length, digestOf(log)],
        };

        log.length = 0;

        return out;
    };

    return { result, state };
}

describe('useTerrainEditor: golden script', () => {
    for (const [mode, style] of [['world', 'color'], ['battle', 'ink']] as const) {
        it(`${mode}, ${style}`, () => {
            vi.spyOn(console, 'error').mockImplementation(() => undefined);

            const { result, state } = setup(mode, style);

            const steps: Record<string, unknown> = { opened: state() };

            const step = (name: string, run: (e: typeof result.current) => void) => {
                act(() => run(result.current));
                steps[name] = state();
            };

            const drag = (pts: [number, number][], alt?: boolean) => {
                const at = ([x, y]: [number, number]) => ({ x, y, ...(alt && { alt }) });

                act(() => result.current.pointer.down(at(pts[0])));

                for (const p of pts.slice(1)) act(() => result.current.pointer.move(at(p)));

                act(() => result.current.pointer.up(at(pts[pts.length - 1])));
            };

            step('move without a stroke', (e) => {
                e.pointer.move({ x: 1, y: 1 });
                e.pointer.up({ x: 1, y: 1 });
                e.undo();
            });
            drag([[50, 50], [120, 60], [180, 140]]);
            steps['first material'] = state();

            MATERIALS.forEach((id, i) => {
                act(() => result.current.setMaterial(id));
                act(() => result.current.setBrush({ size: 10 + i * 5, softness: i / 8 }));
                drag([[40 + i * 40, 30], [40 + i * 40, 200]]);
                steps[`material ${id}`] = state();
            });

            drag([[60, 60], [200, 60]], true);
            steps['alt erases'] = state();
            step('erase switch', (e) => e.setMaterialErase(true));
            drag([[10, 100], [300, 100]]);
            steps['material erase'] = state();
            step('eraser', (e) => {
                e.setMaterialErase(false);
                e.setTool('eraser');
            });
            drag([[200, 10], [200, 290]]);
            steps['erased'] = state();
            step('undo twice', (e) => {
                e.undo();
                e.undo();
            });
            step('redo', (e) => e.redo());
            step('stamps', (e) => {
                e.setTool('stamp');
                e.setBrush({ size: 9999, density: 2, softness: -1 });
            });
            step('stamp brush', (e) => e.setBrush({ size: 40, density: 0.7 }));
            drag([[100, 100], [140, 120], [180, 150]]);
            steps['stamped'] = state();
            step('stamps undone', (e) => e.undo());
            step('mode tool', (e) => e.setTool('mode'));
            step('hovered', (e) => {
                e.pointer.hover({ x: 5, y: 6 });
                e.pointer.hover(null);
            });
            drag([[80, 20], [160, 20], [240, 20]]);
            steps['mode stroke'] = state();
            step('undo all', (e) => {
                for (let i = 0; i < 40; i++) e.undo();
            });
            step('redo some', (e) => {
                for (let i = 0; i < 6; i++) e.redo();
            });
            step('saved', (e) => e.markSaved(e.savePoint()));
            step('saved an older revision', (e) => e.markSaved({ ...e.savePoint(), revision: e.revision() - 1, mask: null }));
            step('silent update', (e) => e.api.updateScene({ seed: 8 }, { undoable: false }));
            step('update from outside', (e) => e.api.updateScene({ seed: 9 }));

            expect(steps).toMatchSnapshot();
        });
    }

    it('all sixteen slots', () => {
        const { result, state } = setup('battle', 'color');

        const slots: number[] = [];

        act(() => {
            for (let i = 0; i < 18; i++) slots.push(result.current.api.ensureMaterial(`m${i}`));
        });
        act(() => result.current.setMaterial('m17'));
        act(() => result.current.pointer.down({ x: 100, y: 100 }));
        act(() => result.current.pointer.up({ x: 100, y: 100 }));

        expect({ slots, state: state() }).toMatchSnapshot();
    });

    it('random strokes, undo and redo', () => {
        const { result, state } = setup('world', 'color');

        const rnd = mulberry32(17);

        const steps: unknown[] = [];

        for (let i = 0; i < 60; i++) {
            act(() => {
                const e = result.current;

                const roll = rnd();

                if (roll < 0.15) return e.undo();

                if (roll < 0.25) return e.redo();

                if (roll < 0.4) return e.setTool(['material', 'stamp', 'eraser', 'mode'][Math.floor(rnd() * 4)]);

                if (roll < 0.55) return e.setMaterial(MATERIALS[Math.floor(rnd() * MATERIALS.length)]);

                e.pointer.down({ x: rnd() * 400, y: rnd() * 300, alt: rnd() < 0.2 });
                e.pointer.move({ x: rnd() * 400, y: rnd() * 300 });
                e.pointer.up({ x: rnd() * 400, y: rnd() * 300 });
            });
            steps.push(digestOf(state()));
        }

        expect(steps).toMatchSnapshot();
    });
});
