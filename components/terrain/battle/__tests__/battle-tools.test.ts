import { beforeEach, describe, expect, it, vi } from 'vitest';

import { battleTools } from '../battle-tools';

import type { TerrainEditorApi } from '@/lib/hooks/terrain';
import { edgeSegment } from '@/lib/utils/battle/grid/obstacles/edge-keys';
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

const onLimit = vi.fn();

const pick = (id: string, override: string | null = null) =>
    battleTools({ grid: 'square', override: { value: override }, newId: () => 'L1', onLimit }).find((t) => t.id === id)!;

describe('battle tools', () => {
    beforeEach(() => onLimit.mockClear());

    it('a lamp or a door the map cannot hold is said at once, not dropped in silence', () => {
        const api = fakeApi();

        const lamp = { id: 'x', x: 9999, y: 9999, radius: 400, color: '#ffb347', intensity: 0.8 };

        const battle = api.scene.battle!;

        const doors = Array.from({ length: 500 }, (_, i) => [`${i}:9:e`, { kind: 'door' as const, material: 'wood' }]);

        api.scene = {
            ...api.scene,
            battle: { ...battle, lights: Array(64).fill(lamp), walls: { '1:0:e': 'stone' }, openings: Object.fromEntries(doors) },
        };

        pick('battle-light').onPointer('down', { x: 20, y: 20 }, api);
        pick('battle-door').onPointer('down', { x: 31, y: 8 }, api);

        expect(onLimit.mock.calls).toEqual([['lights'], ['doors']]);
        expect(api.updateScene).not.toHaveBeenCalled();
    });

    it('a full map still gives a door back', () => {
        const api = fakeApi();

        pick('battle-door').onPointer('down', { x: 31, y: 8 }, api);

        expect(onLimit).not.toHaveBeenCalled();
    });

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

    describe('a quick drag: the pointer reports points far apart', () => {
        const wide = () => {
            const api = fakeApi();

            api.scene = emptyScene('battle', { w: 160, h: 160 }, 'color', 1, 'grass');

            return api;
        };

        const drag = (id: string, points: [number, number][], api = wide(), override = 'obstacle') => {
            const tool = pick(id, override);

            points.forEach(([x, y], i) => tool.onPointer(i === 0 ? 'down' : 'move', { x, y }, api));

            const [x, y] = points[points.length - 1];

            tool.onPointer('up', { x, y }, api);

            return api;
        };

        const wallsOf = (api: ReturnType<typeof fakeApi>) => Object.keys(api.scene.battle?.walls ?? {});

        it('leaves an unbroken wall along the line, without side walls at the corners of the cells', () => {
            // three pixels beside the line: near a corner the crossing wall is the nearer one
            const api = drag('battle-wall', [[35, 8], [35, 90], [35, 152]]);

            expect(wallsOf(api)).toEqual(Array.from({ length: 10 }, (_, y) => `1:${y}:e`));
        });

        it('a slanting wall has no gap: every piece touches the one before', () => {
            const keys = wallsOf(drag('battle-wall', [[20, 20], [140, 90]]));

            expect(keys.length).toBeGreaterThan(8);

            const ends = keys.map((key) => edgeSegment('square', key).map((p) => `${p.x},${p.y}`));

            ends.slice(1).forEach((piece, i) => expect(piece.some((p) => ends[i].includes(p)), keys[i + 1]).toBe(true));
        });

        it('begun on a wall takes the whole stretch away, with its door', () => {
            const api = drag('battle-wall', [[32, 8], [32, 152]]);

            pick('battle-door').onPointer('down', { x: 32, y: 72 }, api);
            drag('battle-wall', [[32, 40], [32, 120]], api);

            expect(wallsOf(api)).toEqual(['1:0:e', '1:1:e', '1:8:e', '1:9:e']);
            expect(api.scene.battle?.openings).toEqual({});
        });

        it('is one undo step from what was there before', () => {
            const api = wide();

            const before = { battle: api.scene.battle };

            drag('battle-wall', [[32, 8], [32, 80], [32, 152]], api);

            const steps = api.updateScene.mock.calls.filter(([, opts]) => (opts as { undoable?: boolean } | undefined)?.undoable !== false);

            expect(steps).toEqual([[{ battle: api.scene.battle }, { before }]]);
        });

        it('marks every cell of the way, also where it leaves the map and comes back', () => {
            const marked = (points: [number, number][]) => Object.keys(drag('battle-cell', points).scene.battle?.cellOverrides ?? {}).sort();

            expect(marked([[8, 40], [152, 40]])).toEqual(Array.from({ length: 10 }, (_, x) => `${x}:2`));
            expect(marked([[136, 40], [200, 40], [200, 100], [136, 100]])).toEqual(['8:2', '8:6', '9:2', '9:6']);
        });
    });

    it('light tool places a light at the cell centre', () => {
        const api = fakeApi();

        pick('battle-light').onPointer('down', { x: 20, y: 20 }, api);

        expect(api.scene.battle?.lights).toMatchObject([{ id: 'L1', x: 150, y: 150 }]);
    });
});
