import { describe, expect, it, vi } from 'vitest';

import { createBuildingTool } from '@/components/terrain/location/BuildingTool';
import type { TerrainEditorApi } from '@/lib/hooks/terrain';
import { createBuildingSelection } from '@/lib/hooks/terrain-location';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainScene } from '@/types/terrain';

function harness() {
    let scene: TerrainScene = {
        v: 1,
        mode: 'location',
        size: { w: 200, h: 200 },
        style: 'color',
        seed: 1,
        base: 'grass',
        materials: ['grass'],
        masks: [],
        stamps: [],
        paths: [],
        labels: [],
        fx: [],
        buildings: [],
    };

    const updates: { undoable?: boolean }[] = [];

    const api = {
        get scene() {
            return scene;
        },
        maskSet: createMaskSet(200, 200, 1),
        tool: 'buildings',
        updateScene: (patch: Partial<TerrainScene>, opts?: { undoable?: boolean }) => {
            scene = { ...scene, ...patch };
            updates.push(opts ?? {});
        },
    } as unknown as TerrainEditorApi;

    const onRejected = vi.fn();

    const selection = createBuildingSelection();

    const tool = createBuildingTool({
        getSettings: () => ({ draft: { shape: 'rect', roof: 'roof-slate', r: 0, kind: 'house' }, snap: false }),
        onRejected,
        selection,
    });

    const setBuildings = (buildings: TerrainScene['buildings']) => {
        scene = { ...scene, buildings };
    };

    return { tool, api, updates, onRejected, selection, setBuildings, scene: () => scene };
}

describe('BuildingTool', () => {
    it('shows a preview while dragging and commits a single undo step on release', () => {
        const h = harness();

        h.tool.onPointer('down', { x: 20, y: 20 }, h.api);
        h.tool.onPointer('move', { x: 60, y: 50 }, h.api);

        expect(h.scene().buildings).toHaveLength(1);

        h.tool.onPointer('move', { x: 70, y: 60 }, h.api);
        h.tool.onPointer('up', { x: 70, y: 60 }, h.api);

        expect(h.scene().buildings).toHaveLength(1);
        expect(h.scene().buildings?.[0].id).not.toBe('__preview__');
        expect(h.updates.filter((u) => u.undoable !== false)).toHaveLength(1);
    });

    it('ignores pointer moves without a press', () => {
        const h = harness();

        h.tool.onPointer('move', { x: 20, y: 20 }, h.api);

        expect(h.updates).toHaveLength(0);
    });

    describe('select and move', () => {
        const house = (id: string, x: number, y: number) => ({
            id,
            x,
            y,
            w: 20,
            h: 20,
            r: 0,
            shape: 'rect' as const,
            roof: 'roof-slate',
            floors: 1 as const,
            kind: 'house' as const,
        });

        it('selects a building on click without changing the scene', () => {
            const h = harness();

            h.setBuildings([house('a', 50, 50)]);
            h.tool.onPointer('down', { x: 52, y: 48 }, h.api);
            h.tool.onPointer('up', { x: 52, y: 48 }, h.api);

            expect(h.selection.get()).toBe('a');
            expect(h.updates).toHaveLength(0);
        });

        it('drags a building as a single undo step', () => {
            const h = harness();

            h.setBuildings([house('a', 50, 50)]);
            h.tool.onPointer('down', { x: 50, y: 50 }, h.api);
            h.tool.onPointer('move', { x: 80, y: 60 }, h.api);
            h.tool.onPointer('move', { x: 90, y: 70 }, h.api);
            h.tool.onPointer('up', { x: 90, y: 70 }, h.api);

            expect(h.scene().buildings).toHaveLength(1);
            expect(h.scene().buildings?.[0]).toMatchObject({ id: 'a', x: 90, y: 70 });
            expect(h.updates.filter((u) => u.undoable !== false)).toHaveLength(1);
        });

        it('refuses to move onto another building', () => {
            const h = harness();

            h.setBuildings([house('a', 50, 50), house('b', 120, 50)]);
            h.tool.onPointer('down', { x: 50, y: 50 }, h.api);
            h.tool.onPointer('move', { x: 115, y: 50 }, h.api);
            h.tool.onPointer('up', { x: 115, y: 50 }, h.api);

            expect(h.scene().buildings?.find((b) => b.id === 'a')).toMatchObject({ x: 50, y: 50 });
        });

        it('clears the selection when pressing empty ground', () => {
            const h = harness();

            h.setBuildings([house('a', 50, 50)]);
            h.tool.onPointer('down', { x: 50, y: 50 }, h.api);
            h.tool.onPointer('up', { x: 50, y: 50 }, h.api);
            h.tool.onPointer('down', { x: 150, y: 150 }, h.api);

            expect(h.selection.get()).toBeNull();
        });
    });
});
