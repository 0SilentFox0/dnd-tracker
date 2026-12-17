import { describe, expect, it, vi } from 'vitest';

import { createBuildingTool } from '@/components/terrain/location/BuildingTool';
import type { TerrainEditorApi } from '@/lib/hooks/terrain';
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

    const tool = createBuildingTool({
        getSettings: () => ({ draft: { shape: 'rect', roof: 'roof-slate', r: 0, kind: 'house' }, snap: false }),
        onRejected,
    });

    return { tool, api, updates, onRejected, scene: () => scene };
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
});
