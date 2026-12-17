// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useTerrainEditor } from '../useTerrainEditor';

import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { emptyScene } from '@/lib/utils/terrain/scene';

vi.mock('@/lib/constants/terrain/stamps', () => ({
    STAMP_CATALOG: {
        color: { tree: { variants: ['a.webp', 'b.webp'], baseScale: 1, footprint: 4 } },
        ink: {},
    },
    stampVariants: (style: string, type: string) =>
        style === 'color' && type === 'tree' ? ['a.webp', 'b.webp'] : [],
}));

const setup = () => {
    const scene = emptyScene('world', { w: 100, h: 100 }, 'color', 7, 'grass');

    const masks = createMaskSet(100, 100, 1);

    const onMasksChanged = vi.fn();

    const hook = renderHook(() =>
        useTerrainEditor({ scene, masks, mode: 'world', onMasksChanged })
    );

    return { hook, masks, onMasksChanged };
};

const stroke = (hook: ReturnType<typeof setup>['hook'], from: number, to: number) => {
    act(() => hook.result.current.pointer.down({ x: from, y: 50 }));
    act(() => hook.result.current.pointer.move({ x: to, y: 50 }));
    act(() => hook.result.current.pointer.up({ x: to, y: 50 }));
};

const at = (masks: ReturnType<typeof createMaskSet>, x: number, y: number) =>
    masks.data[0][(y * masks.w + x) * 4];

describe('useTerrainEditor', () => {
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

    it('scatters stamps into the scene draft as one undoable step', () => {
        const { hook } = setup();

        act(() => hook.result.current.setTool('stamp'));
        act(() => hook.result.current.setBrush({ size: 30, density: 1 }));

        stroke(hook, 50, 50);

        expect(hook.result.current.sceneDraft.stamps.length).toBeGreaterThan(0);

        act(() => hook.result.current.undo());

        expect(hook.result.current.sceneDraft.stamps).toHaveLength(0);
    });

    it('erases painted channels', () => {
        const { hook, masks } = setup();

        stroke(hook, 20, 60);
        act(() => hook.result.current.setTool('eraser'));
        stroke(hook, 40, 40);

        expect(at(masks, 40, 50)).toBe(0);
        expect(hook.result.current.canUndo).toBe(true);
    });

    it('routes pointer events to an extra tool', () => {
        const onPointer = vi.fn();

        const scene = emptyScene('world', { w: 100, h: 100 }, 'color', 7, 'grass');

        const hook = renderHook(() =>
            useTerrainEditor({
                scene,
                masks: createMaskSet(100, 100, 1),
                mode: 'world',
                extraTools: [
                    { id: 'path', icon: () => null, hotkey: 'P', labelKey: 'x', onPointer },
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
                scene: emptyScene('world', { w: 100, h: 100 }, 'color', 1, 'grass'),
                masks: createMaskSet(100, 100, 1),
                mode: 'world',
            })
        );

        act(() => hook.result.current.api.updateScene({ paths: [] }, { undoable: false }));

        expect(hook.result.current.canUndo).toBe(false);

        act(() => hook.result.current.api.updateScene({ seed: 9 }));

        expect(hook.result.current.sceneDraft.seed).toBe(9);
        expect(hook.result.current.canUndo).toBe(true);

        act(() => hook.result.current.undo());

        expect(hook.result.current.sceneDraft.seed).toBe(1);
    });
});
