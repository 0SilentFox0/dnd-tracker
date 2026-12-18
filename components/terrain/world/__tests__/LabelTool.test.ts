import { describe, expect, it, vi } from 'vitest';

import { createLabelTool } from '../LabelTool';

import type { TerrainEditorApi, WorldToolsState } from '@/lib/hooks/terrain';
import { emptyWorldScene } from '@/lib/utils/terrain/world/scene';

const run = async (state?: Partial<WorldToolsState>) => {
    const updateScene = vi.fn();

    const api = { scene: emptyWorldScene({ w: 1000, h: 500 }, 'color', 1), updateScene } as unknown as TerrainEditorApi;

    const tool = createLabelTool(async () => ' Mere ', state ? { current: state as WorldToolsState } : undefined);

    tool.onPointer('down', { x: 10, y: 20 }, api);
    await Promise.resolve();
    await Promise.resolve();

    return updateScene.mock.calls[0]?.[0].labels[0];
};

describe('createLabelTool', () => {
    it('keeps the plain label without a panel state', async () => {
        expect(await run()).toEqual({ text: 'Mere', x: 10, y: 20, size: 24 });
    });

    it('writes the chosen kind, spacing and size step', async () => {
        expect(await run({ labelKind: 'sea', labelSize: 'L' })).toEqual({
            text: 'Mere',
            x: 10,
            y: 20,
            size: 34,
            kind: 'sea',
            spacing: 0.12,
        });
    });
});
