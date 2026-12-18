// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { createFxTool } from '../FxTool';
import { createPathTool } from '../PathTool';

import { useTerrainEditor } from '@/lib/hooks/terrain';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { createPathDraft } from '@/lib/utils/terrain/paths/draft';
import { emptyScene } from '@/lib/utils/terrain/scene';
import { emptyWorldScene, worldMaskSet } from '@/lib/utils/terrain/world/scene';

const setup = (tool: ReturnType<typeof createPathTool>) => {
    const masks = createMaskSet(100, 100, 1);

    const hook = renderHook(() =>
        useTerrainEditor({
            scene: emptyScene('world', { w: 100, h: 100 }, 'color', 1, 'grass'),
            masks,
            mode: 'world',
            extraTools: [tool],
        })
    );

    act(() => hook.result.current.setTool(tool.id));

    return { hook, masks };
};

const drag = (hook: ReturnType<typeof setup>['hook'], pts: [number, number][]) => {
    act(() => hook.result.current.pointer.down({ x: pts[0][0], y: pts[0][1] }));

    for (const [x, y] of pts.slice(1)) act(() => hook.result.current.pointer.move({ x, y }));

    const last = pts[pts.length - 1];

    act(() => hook.result.current.pointer.up({ x: last[0], y: last[1] }));
};

describe('river tool', () => {
    it('writes the lake mask undoably and saves a path', () => {
        const { hook, masks } = setup(createPathTool({ kind: 'river', width: 8 }));

        drag(hook, [[5, 50], [30, 50], [60, 50], [95, 50]]);

        const lake = hook.result.current.sceneDraft.materials.indexOf('lake');

        expect(lake).toBeGreaterThanOrEqual(0);
        expect(masks.data[0][(50 * 100 + 60) * 4 + lake]).toBeGreaterThan(0);
        expect(hook.result.current.dirtyMasks.has(0)).toBe(true);
        expect(hook.result.current.sceneDraft.paths).toHaveLength(1);

        act(() => hook.result.current.undo());
        act(() => hook.result.current.undo());

        expect(masks.data[0][(50 * 100 + 60) * 4 + lake]).toBe(0);
        expect(hook.result.current.sceneDraft.paths).toHaveLength(0);
    });

    it('shows the draft while dragging and saves one smoothed path of the chosen width', () => {
        const draft = createPathDraft();

        const { hook } = setup(createPathTool({ kind: 'river', width: 8, draft }));

        act(() => hook.result.current.pointer.down({ x: 5, y: 50 }));
        act(() => hook.result.current.pointer.move({ x: 30, y: 51 }));

        expect(draft.get()).toMatchObject({ kind: 'river', width: 8 });
        expect(draft.get()?.pts).toHaveLength(2);

        act(() => hook.result.current.pointer.move({ x: 60, y: 49 }));
        act(() => hook.result.current.pointer.up({ x: 60, y: 49 }));

        const { paths } = hook.result.current.sceneDraft;

        expect(draft.get()).toBeNull();
        expect(paths).toHaveLength(1);
        expect(paths[0].w).toBe(8);
        expect(paths[0].pts[0]).toEqual([5, 50]);
    });

    it('Alt+click removes a path in one undo step', () => {
        const { hook } = setup(createPathTool({ kind: 'road', width: 6 }));

        drag(hook, [[5, 50], [60, 50]]);

        act(() => hook.result.current.pointer.down({ x: 30, y: 52, alt: true }));
        act(() => hook.result.current.pointer.up({ x: 30, y: 52, alt: true }));

        expect(hook.result.current.sceneDraft.paths).toHaveLength(0);

        act(() => hook.result.current.undo());

        expect(hook.result.current.sceneDraft.paths).toHaveLength(1);
    });

    it('stores the chosen road style on the path', () => {
        const { hook } = setup(createPathTool({ kind: 'road', width: 6, style: () => 'trail' }));

        drag(hook, [[5, 50], [60, 50]]);

        expect(hook.result.current.sceneDraft.paths[0].style).toBe('trail');
    });

    it('roads touch no masks', () => {
        const { hook, masks } = setup(createPathTool({ kind: 'road', width: 6 }));

        drag(hook, [[5, 50], [60, 50]]);

        expect(hook.result.current.sceneDraft.paths[0].kind).toBe('road');
        expect(masks.data[0].every((v) => v === 0)).toBe(true);
    });
});

describe('fx tool', () => {
    it('paints an fx channel in a grown mask, one undo step per stroke', () => {
        const { hook, masks } = setup(createFxTool('blizzard') as never);

        drag(hook, [[50, 50], [60, 50]]);

        const [fx] = hook.result.current.sceneDraft.fx;

        expect(fx).toMatchObject({ kind: 'blizzard', mask: 3, channel: 3 });
        expect(masks.data[3][(50 * 100 + 55) * 4 + 3]).toBe(255);

        act(() => hook.result.current.undo());

        expect(masks.data[3][(50 * 100 + 55) * 4 + 3]).toBe(0);
    });
});

describe('river tool in a world scene', () => {
    it('adds a stroke path and leaves every mask untouched', () => {
        const scene = emptyWorldScene({ w: 100, h: 100 }, 'color', 1);

        const masks = worldMaskSet({ w: 100, h: 100 });

        const hook = renderHook(() =>
            useTerrainEditor({ scene, masks, mode: 'world', extraTools: [createPathTool({ kind: 'river', width: 6 })] })
        );

        act(() => hook.result.current.setTool('river'));
        drag(hook as never, [[5, 50], [30, 50], [60, 50], [95, 50]]);

        expect(hook.result.current.sceneDraft.paths).toHaveLength(1);

        const { pts, w, ws } = hook.result.current.sceneDraft.paths[0];

        expect(ws).toHaveLength(pts.length);
        expect(ws?.[0]).toBeCloseTo(w);
        expect(ws?.[ws.length - 1]).toBeCloseTo(w * 2.2);
        expect(hook.result.current.dirtyMasks.size).toBe(0);
        expect(masks.data.every((m) => m.every((v) => v === 0))).toBe(true);
    });
});
