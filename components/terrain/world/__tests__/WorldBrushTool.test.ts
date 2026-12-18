import { describe, expect, it, vi } from 'vitest';

import { createWorldBrushTool } from '../WorldBrushTool';

import { worldSlot } from '@/lib/constants/terrain/world-channels';
import type { TerrainEditorApi, WorldBrushState } from '@/lib/hooks/terrain';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { emptyWorldScene, worldMaskSet } from '@/lib/utils/terrain/world/scene';

const setup = (state: Partial<WorldBrushState> = {}) => {
    const scene = emptyWorldScene({ w: 1536, h: 1536 }, 'color', 1);

    const maskSet = worldMaskSet(scene.size);

    const land = worldSlot('land');

    for (let i = 0; i < maskSet.w * maskSet.h; i++) maskSet.data[land.mask][i * 4 + land.channel] = 255;

    const commit = vi.fn();

    const beginMaskEdit = vi.fn(() => ({
        write: (_area: unknown, fn: (set: typeof maskSet) => void) => fn(maskSet),
        commit,
    }));

    const api = { scene, maskSet, tool: 'world-brush', beginMaskEdit } as unknown as TerrainEditorApi;

    const brush = { brush: 'forest', erase: false, size: 30, density: 1, ...state } as WorldBrushState;

    return { tool: createWorldBrushTool({ current: brush }), api, maskSet, commit, beginMaskEdit, land };
};

const at = (set: ReturnType<typeof createMaskSet>, slot: { mask: number; channel: number }, x: number, y: number) =>
    set.data[slot.mask][(y * set.w + x) * 4 + slot.channel];

describe('world brush tool', () => {
    it('paints the forest channel only and commits one edit per stroke', () => {
        const { tool, api, maskSet, commit, beginMaskEdit, land } = setup();

        tool.onPointer('down', { x: 100, y: 100 }, api);
        tool.onPointer('move', { x: 160, y: 100 }, api);
        tool.onPointer('up', { x: 160, y: 100 }, api);

        const forest = worldSlot('forest');

        expect(at(maskSet, forest, 67, 67)).toBeGreaterThan(0);
        expect(at(maskSet, forest, 107, 67)).toBeGreaterThan(0);
        expect(at(maskSet, land, 67, 67)).toBe(255);
        expect(beginMaskEdit).toHaveBeenCalledTimes(1);
        expect(commit).toHaveBeenCalledTimes(1);
    });

    it('sea lowers the land channel', () => {
        const { tool, api, maskSet, land } = setup({ brush: 'sea' });

        tool.onPointer('down', { x: 300, y: 300 }, api);
        tool.onPointer('up', { x: 300, y: 300 }, api);

        expect(at(maskSet, land, 200, 200)).toBeLessThan(255);
    });

    it('reports a cursor that is dashed while erasing', () => {
        const { tool, api } = setup({ erase: true, size: 42 });

        expect(tool.cursor?.(api)).toEqual({ size: 42, dashed: true });
    });
});
