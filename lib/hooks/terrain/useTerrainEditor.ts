'use client';

import { useState } from 'react';

import type { MaskEdit, TerrainEditorApi, TerrainPoint, TerrainPointerPhase, TerrainToolDef } from './editor-types';
import { useTerrainBrush } from './useTerrainBrush';
import { useTerrainDraft } from './useTerrainDraft';
import { useTerrainHistory } from './useTerrainHistory';
import { useTerrainStroke } from './useTerrainStroke';

import type { DirtyRect } from '@/lib/utils/terrain/mask/brush';
import { growMaskSet, type MaskSet } from '@/lib/utils/terrain/mask/layers';
import { createTileLog } from '@/lib/utils/terrain/mask/tiles';
import type { TerrainMode, TerrainScene } from '@/types/terrain';

interface Args {
    scene: TerrainScene;
    masks: MaskSet;
    mode: TerrainMode;
    extraTools?: TerrainToolDef[];
    initialTool?: string;
    stampTypes?: readonly string[];
    onMasksChanged?: (dirty?: DirtyRect | null, masks?: readonly number[]) => void;
    groundOf?: (p: TerrainPoint) => TerrainPoint;
}

// Pointer coordinates are in scene units.
export function useTerrainEditor({
    scene,
    masks,
    mode,
    extraTools = [],
    initialTool = 'material',
    stampTypes,
    onMasksChanged,
    groundOf,
}: Args) {
    const draft = useTerrainDraft(scene, masks);

    const { sceneDraft, maskSet, dirty, dirtyMasks, revision, markSaved } = draft;

    const [tool, setTool] = useState<string>(initialTool);

    const settings = useTerrainBrush({ scene, mode, stampTypes, draft });

    const { record, ...history } = useTerrainHistory(draft, onMasksChanged);

    const stroke = useTerrainStroke({
        draft,
        tool,
        settings,
        scale: masks.w / scene.size.w,
        onPainted: onMasksChanged,
        onDone: record,
    });

    const updateScene: TerrainEditorApi['updateScene'] = (patch, opts) => {
        const current = draft.current();

        const before: Partial<TerrainScene> = {};

        for (const key of Object.keys(patch) as (keyof TerrainScene)[])
            Object.assign(before, { [key]: current[key] });

        draft.commitScene({ ...current, ...patch });

        if (opts?.undoable === false) draft.markChanged();
        else record({ kind: 'scene', before: opts?.before ?? before, after: patch });
    };

    const beginMaskEdit = (): MaskEdit => {
        const tiles = createTileLog(maskSet);

        return {
            write(area, fn, only) {
                const touched = only ?? maskSet.data.map((_, i) => i);

                growMaskSet(maskSet, Math.max(-1, ...touched) + 1);
                tiles.remember(area, touched);

                const rect = fn(maskSet) ?? area;

                for (const m of touched) draft.touchMask(m);

                onMasksChanged?.(rect, touched);
            },
            commit() {
                const diff = tiles.diff();

                tiles.clear();

                if (diff.length > 0) record({ kind: 'mask', diff });
            },
        };
    };

    const api: TerrainEditorApi = {
        get scene() {
            return draft.current();
        },
        maskSet,
        tool,
        setTool,
        ground: groundOf,
        updateScene,
        ensureMaterial: draft.ensureMaterial,
        beginMaskEdit,
    };

    const custom = extraTools.find((t) => t.id === tool);

    const route = (phase: TerrainPointerPhase) => (p: TerrainPoint) => {
        if (custom) custom.onPointer(phase, p, api);
        else stroke[phase](p);
    };

    return {
        tool,
        setTool,
        ...settings,
        pointer: {
            down: route('down'),
            move: route('move'),
            up: route('up'),
            hover: (p: TerrainPoint | null) => custom?.onHover?.(p, api),
        },
        ...history,
        dirty,
        api,
        sceneDraft,
        maskSet,
        dirtyMasks,
        revision,
        markSaved,
    };
}
