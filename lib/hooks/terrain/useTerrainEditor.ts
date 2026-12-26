'use client';

import { type RefObject, useRef, useState } from 'react';

import type {
    MaskEdit,
    TerrainEditorApi,
    TerrainPoint,
    TerrainPointerPhase,
    TerrainToolDef,
} from './editor-types';
import { useTerrainBrush } from './useTerrainBrush';
import { type TerrainDraft, useTerrainDraft } from './useTerrainDraft';
import { useTerrainHistory } from './useTerrainHistory';
import { useTerrainStroke } from './useTerrainStroke';

import type { HistoryStep } from '@/lib/utils/terrain/history';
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
    onMasksChanged?: (
        dirty?: DirtyRect | null,
        masks?: readonly number[]
    ) => void;
    /** Stamps of a stroke still being drawn: the picture shows them, React gets the scene with the release. */
    onStampsChanged?: (scene: TerrainScene) => void;
    groundOf?: (p: TerrainPoint) => TerrainPoint;
}

/** Writes of a mode's tool to the masks; `commit` makes them one step. */
function createMaskEdit(
    draft: TerrainDraft,
    record: (step: HistoryStep) => void,
    onMasksChanged: Args['onMasksChanged']
): MaskEdit {
    const { maskSet } = draft;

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
}

/** One gesture of the picked tool is one step of the history */
function toolPointer({
    custom,
    api,
    stroke,
    drawing,
    history,
    catchUp,
}: {
    custom: TerrainToolDef | undefined;
    api: TerrainEditorApi;
    stroke: ReturnType<typeof useTerrainStroke>;
    drawing: RefObject<boolean>;
    history: Pick<
        ReturnType<typeof useTerrainHistory>,
        'beginStroke' | 'endStroke' | 'cancelStroke'
    >;
    catchUp: () => void;
}) {
    const send = (phase: TerrainPointerPhase, p: TerrainPoint) => {
        if (custom) custom.onPointer(phase, p, api);
        else stroke[phase](p);
    };

    const route = (phase: TerrainPointerPhase) => (p: TerrainPoint) => {
        if (phase === 'down') {
            drawing.current = true;
            history.beginStroke();
        }

        send(phase, p);

        if (phase !== 'up') return;

        drawing.current = false;
        history.endStroke();
        catchUp();
    };

    return {
        down: route('down'),
        move: route('move'),
        up: route('up'),
        // the tool ends its gesture as usual, then everything it recorded is taken back
        cancel: (p: TerrainPoint) => {
            send('up', p);
            drawing.current = false;
            history.cancelStroke();
        },
        hover: (p: TerrainPoint | null) => custom?.onHover?.(p, api),
    };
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
    onStampsChanged,
    groundOf,
}: Args) {
    const draft = useTerrainDraft(scene, masks);

    const {
        sceneDraft,
        maskSet,
        dirty,
        dirtyMasks,
        revision,
        markSaved,
        forgetSaved,
    } = draft;

    const [tool, setTool] = useState<string>(initialTool);

    const settings = useTerrainBrush({ scene, mode, stampTypes, draft });

    const { record, beginStroke, endStroke, cancelStroke, ...history } =
        useTerrainHistory(draft, onMasksChanged);

    const drawing = useRef(false);

    // a tool picked in the middle of a stroke would get its release, and the stroke would miss the history
    const pickTool = (next: string) => {
        if (!drawing.current) setTool(next);
    };

    const drawStamps = (next: TerrainScene) => {
        draft.stageScene(next);
        onStampsChanged?.(next);
    };

    const stroke = useTerrainStroke({
        draft,
        tool,
        settings,
        scale: masks.w / scene.size.w,
        onPainted: onMasksChanged,
        onSprayed: drawStamps,
        onDone: record,
    });

    const updateScene: TerrainEditorApi['updateScene'] = (patch, opts) => {
        const current = draft.current();

        const stampsOnly = !!patch.stamps && Object.keys(patch).length === 1;

        if (opts?.undoable === false && drawing.current && stampsOnly)
            return drawStamps({ ...current, ...patch });

        const before: Partial<TerrainScene> = {};

        for (const key of Object.keys(patch) as (keyof TerrainScene)[])
            Object.assign(before, { [key]: current[key] });

        draft.commitScene({ ...current, ...patch });

        if (opts?.undoable === false) draft.markChanged();
        else
            record({
                kind: 'scene',
                before: opts?.before ?? before,
                after: patch,
            });
    };

    const api: TerrainEditorApi = {
        get scene() {
            return draft.current();
        },
        maskSet,
        tool,
        setTool: pickTool,
        ground: groundOf,
        updateScene,
        ensureMaterial: draft.ensureMaterial,
        beginMaskEdit: () => createMaskEdit(draft, record, onMasksChanged),
    };

    const custom = extraTools.find((t) => t.id === tool);

    const pointer = toolPointer({
        custom,
        api,
        stroke,
        drawing,
        history: { beginStroke, endStroke, cancelStroke },
        catchUp: draft.catchUp,
    });

    return {
        tool,
        setTool: pickTool,
        ...settings,
        pointer,
        ...history,
        dirty,
        api,
        sceneDraft,
        maskSet,
        dirtyMasks,
        revision,
        markSaved,
        forgetSaved,
    };
}
