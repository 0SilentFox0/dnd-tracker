import { describe, expect, it, vi } from 'vitest';

import { battleTools } from '../battle-tools';

import type { TerrainEditorApi } from '@/lib/hooks/terrain';
import { emptyScene } from '@/lib/utils/terrain/scene';

function fakeApi() {
    const api = {
        scene: emptyScene('battle', { w: 64, h: 64 }, 'color', 1, 'grass'),
        maskSet: { w: 64, h: 64, data: [] },
        tool: 'battle-cell',
        updateScene: vi.fn((patch: Record<string, unknown>, _opts?: unknown) => {
            api.scene = { ...api.scene, ...patch };
        }),
    };

    return api as typeof api & TerrainEditorApi;
}

const pick = (id: string, override: string | null = null) =>
    battleTools({ grid: 'square', override: { value: override }, newId: () => 'L1' }).find((t) => t.id === id)!;

describe('battle tools', () => {
    it('cell tool writes the chosen override to battle.cellOverrides', () => {
        const api = fakeApi();

        pick('battle-cell', 'none').onPointer('down', { x: 20, y: 36 }, api);

        expect(api.scene.battle?.cellOverrides).toEqual({ '1:2': 'none' });
    });

    it('cell tool with "from masks" clears an override', () => {
        const api = fakeApi();

        pick('battle-cell', 'stone').onPointer('down', { x: 4, y: 4 }, api);
        pick('battle-cell', null).onPointer('down', { x: 4, y: 4 }, api);

        expect(api.scene.battle?.cellOverrides).toEqual({});
    });

    it('wall tool paints along a drag and the door tool needs a wall', () => {
        const api = fakeApi();

        const wall = pick('battle-wall');

        wall.onPointer('down', { x: 31, y: 8 }, api);
        wall.onPointer('move', { x: 31, y: 24 }, api);
        wall.onPointer('up', { x: 31, y: 24 }, api);

        expect(Object.keys(api.scene.battle?.walls ?? {})).toEqual(['1:0:e', '1:1:e']);

        pick('battle-door').onPointer('down', { x: 31, y: 8 }, api);

        expect(api.scene.battle?.openings['1:0:e']).toMatchObject({ kind: 'door' });
    });

    it('cells are marked along a drag and walls start at the first edge on the way, each as one undo step', () => {
        const api = fakeApi();

        const start = api.scene.battle;

        const cell = pick('battle-cell', 'none');

        for (const x of [20, 36, 40, 52]) cell.onPointer(x === 20 ? 'down' : 'move', { x, y: 36 }, api);

        cell.onPointer('up', { x: 52, y: 36 }, api);

        const { battle } = api.scene;

        expect(battle?.cellOverrides).toEqual({ '1:2': 'none', '2:2': 'none', '3:2': 'none' });

        const steps = () => api.updateScene.mock.calls.filter(([, opts]) => (opts as { undoable?: boolean } | undefined)?.undoable !== false);

        expect(steps()).toEqual([[{ battle }, { before: { battle: start } }]]);

        const wall = pick('battle-wall');

        wall.onPointer('down', { x: 31, y: 8 }, api);
        wall.onPointer('move', { x: 31, y: 24 }, api);
        wall.onPointer('up', { x: 31, y: 24 }, api);

        expect(steps().slice(1)).toEqual([[{ battle: api.scene.battle }, { before: { battle } }]]);
        expect(Object.keys(api.scene.battle?.walls ?? {})).toHaveLength(2);
    });

    it('light tool places a light at the cell centre', () => {
        const api = fakeApi();

        pick('battle-light').onPointer('down', { x: 20, y: 20 }, api);

        expect(api.scene.battle?.lights).toMatchObject([{ id: 'L1', x: 150, y: 150 }]);
    });
});
