// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { createFxTool } from '../FxTool';
import { createPathTool } from '../PathTool';

import { useTerrainEditor } from '@/lib/hooks/terrain';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { emptyScene } from '@/lib/utils/terrain/scene';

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
