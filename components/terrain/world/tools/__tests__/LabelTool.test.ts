import { describe, expect, it, vi } from 'vitest';

import { createLabelTool } from '../LabelTool';

import type { TerrainEditorApi, WorldToolsState } from '@/lib/hooks/terrain';
import { emptyWorldScene } from '@/lib/utils/terrain/world/scene';

const run = (state: Partial<WorldToolsState>, phase: 'down' | 'move' = 'down') => {
    const updateScene = vi.fn();

    const api = { scene: emptyWorldScene({ w: 1000, h: 500 }, 'color', 1), updateScene } as unknown as TerrainEditorApi;

    createLabelTool({ current: state as WorldToolsState }).onPointer(phase, { x: 10, y: 20 }, api);

    return updateScene.mock.calls[0]?.[0].labels[0];
};

describe('createLabelTool', () => {
    it('places the typed text with the chosen kind, spacing and size step', () => {
        expect(run({ labelText: ' Mere ', labelKind: 'sea', labelSize: 'L' })).toEqual({
            text: 'Mere',
            x: 10,
            y: 20,
            size: 34,
            kind: 'sea',
            spacing: 0.12,
        });
    });

    it('defaults to a medium region label', () => {
        expect(run({ labelText: 'Realm' })).toMatchObject({ kind: 'region', size: 22 });
    });

    it('places nothing without text or on non-down phases', () => {
        expect(run({ labelText: '  ' })).toBeUndefined();
        expect(run({ labelText: 'x' }, 'move')).toBeUndefined();
    });
});
