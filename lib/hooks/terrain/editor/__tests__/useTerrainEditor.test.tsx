// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useTerrainEditor } from '../useTerrainEditor';

import { MAX_TERRAIN_STAMPS } from '@/lib/constants/terrain/limits';
import type { TerrainToolDef } from '@/lib/hooks/terrain/editor/types';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { emptyScene } from '@/lib/utils/terrain/scene';

vi.mock('@/lib/constants/terrain/stamps', () => ({
    STAMP_CATALOG: {
        color: {
            tree: {
                variants: ['a.webp', 'b.webp'],
                baseScale: 1,
                footprint: 0.004,
            },
        },
        ink: {},
    },
    stampVariants: (style: string, type: string) =>
        style === 'color' && type === 'tree' ? ['a.webp', 'b.webp'] : [],
}));

const setup = (extraTools?: TerrainToolDef[]) => {
    const scene = emptyScene('world', { w: 100, h: 100 }, 'color', 7, 'grass');

    const masks = createMaskSet(100, 100, 1);

    const onMasksChanged = vi.fn();

    const onStampsChanged = vi.fn();

    let renders = 0;

    const hook = renderHook(() => {
        renders++;

        return useTerrainEditor({
            scene,
            masks,
            mode: 'world',
            extraTools,
            onMasksChanged,
            onStampsChanged,
        });
    });

    return {
        hook,
        masks,
        onMasksChanged,
        onStampsChanged,
        renders: () => renders,
    };
};

const stroke = (
    hook: ReturnType<typeof setup>['hook'],
    from: number,
    to: number
) => {
    act(() => hook.result.current.pointer.down({ x: from, y: 50 }));
    act(() => hook.result.current.pointer.move({ x: to, y: 50 }));
    act(() => hook.result.current.pointer.up({ x: to, y: 50 }));
};

const at = (masks: ReturnType<typeof createMaskSet>, x: number, y: number) =>
    masks.data[0][(y * masks.w + x) * 4];

describe('useTerrainEditor', () => {
    it('keeps the tool of a stroke until its release, so the stroke stays one undo step', () => {
        const { hook, masks } = setup();

        act(() => hook.result.current.pointer.down({ x: 20, y: 50 }));
        act(() => hook.result.current.setTool('stamp'));
        act(() => hook.result.current.pointer.move({ x: 60, y: 50 }));
        act(() => hook.result.current.pointer.up({ x: 60, y: 50 }));

        expect(hook.result.current.tool).toBe('material');
        expect(hook.result.current.canUndo).toBe(true);
        expect(hook.result.current.dirty).toBe(true);

        act(() => hook.result.current.undo());

        expect(at(masks, 40, 50)).toBe(0);
    });

    it('takes a cancelled stroke back: nothing to save, redo kept', () => {
        const { hook, masks } = setup();

        stroke(hook, 20, 30);
        act(() => hook.result.current.undo());
        act(() => hook.result.current.pointer.down({ x: 60, y: 50 }));
        act(() => hook.result.current.pointer.move({ x: 80, y: 50 }));
        expect(at(masks, 70, 50)).toBe(255);

        act(() => hook.result.current.pointer.cancel({ x: 80, y: 50 }));

        expect(at(masks, 70, 50)).toBe(0);
        expect(hook.result.current.canUndo).toBe(false);
        expect(hook.result.current.canRedo).toBe(true);
    });

    it('takes the stamps of a cancelled stroke back', () => {
        const { hook, onStampsChanged } = setup();

        act(() => hook.result.current.setTool('stamp'));
        act(() => hook.result.current.setStampType('tree'));
        act(() => hook.result.current.pointer.down({ x: 20, y: 50 }));
        expect(onStampsChanged).toHaveBeenCalled();

        act(() => hook.result.current.pointer.cancel({ x: 20, y: 50 }));

        expect(hook.result.current.sceneDraft.stamps).toEqual([]);
        expect(hook.result.current.canUndo).toBe(false);
    });

    it('paints the mask in one history entry and undoes it', () => {
        const { hook, masks, onMasksChanged } = setup();

        stroke(hook, 20, 60);

        expect(at(masks, 40, 50)).toBe(255);
        expect(hook.result.current.sceneDraft.materials).toHaveLength(1);
        expect(hook.result.current.dirty).toBe(true);
        expect(hook.result.current.dirtyMasks.has(0)).toBe(true);
        expect(onMasksChanged).toHaveBeenCalled();
        expect(hook.result.current.canUndo).toBe(true);

        act(() => hook.result.current.undo());

        expect(at(masks, 40, 50)).toBe(0);
        expect(hook.result.current.canUndo).toBe(false);
        expect(hook.result.current.canRedo).toBe(true);

        act(() => hook.result.current.redo());

        expect(at(masks, 40, 50)).toBe(255);
    });

    describe('unsaved state', () => {
        const save = (hook: ReturnType<typeof setup>['hook']) => {
            const point = hook.result.current.savePoint();

            act(() => hook.result.current.markSaved(point));
        };

        it('is clean once every stroke is undone, dirty again after redo', () => {
            const { hook } = setup();

            stroke(hook, 20, 60);
            act(() => hook.result.current.undo());
            expect(hook.result.current.dirty).toBe(false);

            act(() => hook.result.current.redo());
            expect(hook.result.current.dirty).toBe(true);
        });

        it('moves the clean point with a save', () => {
            const { hook } = setup();

            stroke(hook, 20, 60);
            save(hook);
            expect(hook.result.current.dirty).toBe(false);

            act(() => hook.result.current.undo());
            expect(hook.result.current.dirty).toBe(true);

            act(() => hook.result.current.redo());
            expect(hook.result.current.dirty).toBe(false);
        });

        it('stays dirty over a change that no undo step holds', () => {
            const { hook } = setup();

            stroke(hook, 20, 60);
            act(() =>
                hook.result.current.api.updateScene(
                    { seed: 99 },
                    { undoable: false }
                )
            );
            act(() => hook.result.current.undo());

            expect(hook.result.current.dirty).toBe(true);
        });

        it('a save that failed may have got through: nothing reads as clean until the next one', () => {
            const { hook } = setup();

            stroke(hook, 20, 60);
            act(() => hook.result.current.forgetSaved());
            act(() => hook.result.current.undo());

            expect(hook.result.current.dirty).toBe(true);
        });

        it('a save taken in the middle of a stroke is no clean point', () => {
            const { hook } = setup();

            act(() => hook.result.current.pointer.down({ x: 20, y: 50 }));

            const point = hook.result.current.savePoint();

            act(() => hook.result.current.pointer.up({ x: 60, y: 50 }));
            act(() => hook.result.current.markSaved(point));
            act(() => hook.result.current.undo());

            expect(hook.result.current.dirty).toBe(true);
        });
    });

    it('undo and redo report only the tiles and masks they changed', () => {
        const { hook, onMasksChanged } = setup();

        act(() => hook.result.current.setBrush({ size: 4 }));
        stroke(hook, 20, 30);

        for (const step of ['undo', 'redo'] as const) {
            onMasksChanged.mockClear();
            act(() => hook.result.current[step]());

            expect(onMasksChanged.mock.calls).toEqual([
                [{ x0: 0, y0: 0, x1: 64, y1: 64 }, [0]],
            ]);
        }
    });

    it('scatters stamps into the scene draft as one undoable step', () => {
        const { hook } = setup();

        act(() => hook.result.current.setTool('stamp'));
        act(() => hook.result.current.setBrush({ size: 30, density: 1 }));

        stroke(hook, 50, 50);

        expect(hook.result.current.sceneDraft.stamps.length).toBeGreaterThan(0);

        act(() => hook.result.current.undo());

        expect(hook.result.current.sceneDraft.stamps).toHaveLength(0);
    });

    it('a spray stops at the number of objects a scene may be saved with', () => {
        const full = Array.from({ length: MAX_TERRAIN_STAMPS - 2 }, () => ({
            t: 'tree',
            v: 0,
            x: 1,
            y: 1,
            s: 1,
            r: 0,
        }));

        const { hook } = setup();

        act(() =>
            hook.result.current.api.updateScene({ stamps: full as never })
        );
        act(() => hook.result.current.setTool('stamp'));
        act(() => hook.result.current.setBrush({ size: 40, density: 1 }));
        stroke(hook, 50, 60);

        expect(hook.result.current.sceneDraft.stamps).toHaveLength(
            MAX_TERRAIN_STAMPS
        );

        stroke(hook, 70, 80);

        expect(hook.result.current.sceneDraft.stamps).toHaveLength(
            MAX_TERRAIN_STAMPS
        );
    });

    it('a spray is drawn while the pointer moves and rendered once, on release', () => {
        const { hook, onStampsChanged, renders } = setup();

        act(() => hook.result.current.setTool('stamp'));
        act(() => hook.result.current.setBrush({ size: 5, density: 1 }));

        const before = renders();

        act(() => hook.result.current.pointer.down({ x: 5, y: 50 }));

        for (let x = 10; x < 95; x += 5)
            act(() => hook.result.current.pointer.move({ x, y: 50 }));

        const drawn = onStampsChanged.mock.lastCall?.[0];

        expect(renders()).toBe(before);
        expect(onStampsChanged.mock.calls.length).toBeGreaterThan(5);
        expect(drawn.stamps.length).toBeGreaterThan(5);
        expect(hook.result.current.api.scene).toBe(drawn);

        act(() => hook.result.current.pointer.up({ x: 95, y: 50 }));

        expect(renders()).toBe(before + 1);
        expect(hook.result.current.sceneDraft).toBe(drawn);
        expect(hook.result.current.dirty).toBe(true);

        act(() => hook.result.current.undo());

        expect(hook.result.current.sceneDraft.stamps).toHaveLength(0);
        expect(hook.result.current.canUndo).toBe(false);
    });

    it('a tool that takes stamps away step by step is rendered on release too', () => {
        const eraser: TerrainToolDef = {
            id: 'sweep',
            onPointer: (phase, _p, api) => {
                if (phase === 'move')
                    api.updateScene(
                        { stamps: api.scene.stamps.slice(1) },
                        { undoable: false }
                    );
            },
        } as TerrainToolDef;

        const { hook, onStampsChanged, renders } = setup([eraser]);

        act(() => hook.result.current.setTool('stamp'));
        act(() => hook.result.current.setBrush({ size: 30, density: 1 }));
        stroke(hook, 30, 70);

        const count = hook.result.current.sceneDraft.stamps.length;

        act(() => hook.result.current.setTool('sweep'));
        onStampsChanged.mockClear();

        const before = renders();

        act(() => hook.result.current.pointer.down({ x: 5, y: 50 }));
        act(() => hook.result.current.pointer.move({ x: 6, y: 50 }));
        act(() => hook.result.current.pointer.move({ x: 7, y: 50 }));

        expect(renders()).toBe(before);
        expect(onStampsChanged).toHaveBeenCalledTimes(2);

        act(() => hook.result.current.pointer.up({ x: 7, y: 50 }));

        expect(hook.result.current.sceneDraft.stamps).toHaveLength(count - 2);

        // outside a stroke the change is rendered at once
        act(() =>
            hook.result.current.api.updateScene(
                { stamps: [] },
                { undoable: false }
            )
        );

        expect(hook.result.current.sceneDraft.stamps).toHaveLength(0);
        expect(onStampsChanged).toHaveBeenCalledTimes(2);
    });

    it('erases painted channels', () => {
        const { hook, masks } = setup();

        stroke(hook, 20, 60);
        act(() => hook.result.current.setTool('eraser'));
        stroke(hook, 40, 40);

        expect(at(masks, 40, 50)).toBe(0);
        expect(hook.result.current.canUndo).toBe(true);
    });

    it('erases with the material tool under Alt or the paint-erase switch', () => {
        const { hook, masks } = setup();

        stroke(hook, 20, 60);
        act(() =>
            hook.result.current.pointer.down({ x: 40, y: 50, alt: true })
        );
        act(() => hook.result.current.pointer.up({ x: 40, y: 50, alt: true }));

        expect(at(masks, 40, 50)).toBe(0);

        stroke(hook, 20, 60);
        act(() => hook.result.current.setMaterialErase(true));
        stroke(hook, 40, 40);

        expect(at(masks, 40, 50)).toBe(0);
    });

    it('routes pointer events to an extra tool', () => {
        const onPointer = vi.fn();

        const scene = emptyScene(
            'world',
            { w: 100, h: 100 },
            'color',
            7,
            'grass'
        );

        const hook = renderHook(() =>
            useTerrainEditor({
                scene,
                masks: createMaskSet(100, 100, 1),
                mode: 'world',
                extraTools: [
                    {
                        id: 'path',
                        icon: () => null,
                        hotkey: 'P',
                        labelKey: 'x',
                        group: 'objects',
                        onPointer,
                    },
                ],
            })
        );

        act(() => hook.result.current.setTool('path'));
        act(() => hook.result.current.pointer.down({ x: 1, y: 2 }));

        expect(onPointer).toHaveBeenCalledWith(
            'down',
            { x: 1, y: 2 },
            expect.objectContaining({ tool: 'path' })
        );
        expect(hook.result.current.canUndo).toBe(false);
    });

    it('updateScene records a scene undo step unless undoable is false', () => {
        const hook = renderHook(() =>
            useTerrainEditor({
                scene: emptyScene(
                    'world',
                    { w: 100, h: 100 },
                    'color',
                    1,
                    'grass'
                ),
                masks: createMaskSet(100, 100, 1),
                mode: 'world',
            })
        );

        act(() =>
            hook.result.current.api.updateScene(
                { paths: [] },
                { undoable: false }
            )
        );

        expect(hook.result.current.canUndo).toBe(false);

        act(() => hook.result.current.api.updateScene({ seed: 9 }));

        expect(hook.result.current.sceneDraft.seed).toBe(9);
        expect(hook.result.current.canUndo).toBe(true);

        act(() => hook.result.current.undo());

        expect(hook.result.current.sceneDraft.seed).toBe(1);
    });
    it('updateScene({ before }) makes a multi-commit stroke undo as one step', () => {
        const hook = renderHook(() =>
            useTerrainEditor({
                scene: emptyScene(
                    'world',
                    { w: 100, h: 100 },
                    'color',
                    1,
                    'grass'
                ),
                masks: createMaskSet(100, 100, 1),
                mode: 'world',
            })
        );

        act(() =>
            hook.result.current.api.updateScene(
                { seed: 5 },
                { undoable: false }
            )
        );
        act(() =>
            hook.result.current.api.updateScene(
                { seed: 9 },
                { undoable: false }
            )
        );
        act(() =>
            hook.result.current.api.updateScene(
                { seed: 9 },
                { before: { seed: 1 } }
            )
        );

        act(() => hook.result.current.undo());

        expect(hook.result.current.sceneDraft.seed).toBe(1);
        expect(hook.result.current.canUndo).toBe(false);
    });

    it('beginMaskEdit writes are dirty-tracked and undone as one step', () => {
        const { hook, masks, onMasksChanged } = setup();

        act(() => {
            const edit = hook.result.current.api.beginMaskEdit();

            for (const x of [10, 70]) {
                edit.write({ x0: x, y0: 10, x1: x + 5, y1: 15 }, (set) => {
                    set.data[0][(12 * set.w + x + 1) * 4] = 200;
                });
            }

            edit.commit();
        });

        expect(at(masks, 11, 12)).toBe(200);
        expect(at(masks, 71, 12)).toBe(200);
        expect(hook.result.current.dirtyMasks.has(0)).toBe(true);
        expect(onMasksChanged).toHaveBeenCalled();

        act(() => hook.result.current.undo());

        expect(at(masks, 11, 12)).toBe(0);
        expect(at(masks, 71, 12)).toBe(0);
        expect(hook.result.current.canUndo).toBe(false);
    });

    it('an empty mask edit records no undo step', () => {
        const { hook } = setup();

        act(() => {
            const edit = hook.result.current.api.beginMaskEdit();

            edit.write({ x0: 0, y0: 0, x1: 4, y1: 4 }, () => null);
            edit.commit();
        });

        expect(hook.result.current.canUndo).toBe(false);
    });

    it('ensureMaterial refuses a 17th material without throwing', () => {
        const { hook } = setup();

        const ids = Array.from({ length: 16 }, (_, i) => `m${i}`);

        act(() => {
            for (const id of ids) hook.result.current.api.ensureMaterial(id);
        });

        expect(hook.result.current.sceneDraft.materials).toHaveLength(16);
        expect(hook.result.current.api.ensureMaterial('m16')).toBe(-1);
        expect(hook.result.current.api.ensureMaterial('m3')).toBe(3);
        expect(hook.result.current.sceneDraft.materials).toHaveLength(16);
    });

    it('beginMaskEdit grows the mask set for a higher mask index', () => {
        const { hook, masks } = setup();

        act(() => {
            const edit = hook.result.current.api.beginMaskEdit();

            edit.write(
                { x0: 0, y0: 0, x1: 4, y1: 4 },
                (set) => {
                    set.data[3][0] = 9;
                },
                [3]
            );
            edit.commit();
        });

        expect(masks.data).toHaveLength(4);
        expect(masks.data[3][0]).toBe(9);
        expect(hook.result.current.dirtyMasks.has(3)).toBe(true);
    });

    it('ensureMaterial never takes a slot used by an fx mask', () => {
        const scene = {
            ...emptyScene('world', { w: 100, h: 100 }, 'color', 1, 'grass'),
            materials: Array.from({ length: 13 }, (_, i) => `m${i}`),
            fx: [
                { kind: 'blizzard' as const, mask: 3, channel: 3 },
                { kind: 'fog' as const, mask: 3, channel: 1 },
            ],
        };

        const hook = renderHook(() =>
            useTerrainEditor({
                scene,
                masks: createMaskSet(100, 100, 4),
                mode: 'world',
            })
        );

        expect(hook.result.current.api.ensureMaterial('m13')).toBe(-1);
        expect(hook.result.current.sceneDraft.materials).toHaveLength(13);
        expect(hook.result.current.api.ensureMaterial('m5')).toBe(5);
    });

    describe('hover', () => {
        const withTool = (onHover: () => void, onPointer = vi.fn()) => {
            const scene = emptyScene(
                'world',
                { w: 100, h: 100 },
                'color',
                7,
                'grass'
            );

            const masks = createMaskSet(100, 100, 1);

            const hook = renderHook(() =>
                useTerrainEditor({
                    scene,
                    masks,
                    mode: 'world',
                    extraTools: [
                        {
                            id: 'x',
                            icon: () => null,
                            hotkey: 'X',
                            labelKey: 'x',
                            group: 'objects',
                            onPointer,
                            onHover,
                        },
                    ],
                })
            );

            return { hook, masks, onPointer };
        };

        it('forwards hover to the active extra tool, never as a pointer phase', () => {
            const onHover = vi.fn<() => void>();

            const { hook, onPointer } = withTool(onHover);

            act(() => hook.result.current.setTool('x'));
            act(() => hook.result.current.pointer.hover({ x: 5, y: 6 }));

            expect(onHover).toHaveBeenCalledWith(
                { x: 5, y: 6 },
                expect.anything()
            );
            expect(onPointer).not.toHaveBeenCalled();

            act(() => hook.result.current.pointer.hover(null));

            expect(onHover).toHaveBeenLastCalledWith(null, expect.anything());
        });

        it('is a no-op for core tools', () => {
            const onHover = vi.fn<() => void>();

            const { hook, masks } = withTool(onHover);

            act(() => hook.result.current.pointer.hover({ x: 50, y: 50 }));

            expect(onHover).not.toHaveBeenCalled();
            expect(masks.data[0].every((v) => v === 0)).toBe(true);
            expect(hook.result.current.dirty).toBe(false);
        });
    });
});
