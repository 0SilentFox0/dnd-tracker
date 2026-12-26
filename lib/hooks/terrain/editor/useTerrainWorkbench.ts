import { useEffect, useRef, useState } from 'react';

import { CORE_TOOLS, type CoreTerrainTool, type TerrainPoint, type TerrainToolDef } from './types';
import { useActiveStroke } from './useActiveStroke';
import { useTerrainEditor } from './useTerrainEditor';
import { useTerrainExit } from './useTerrainExit';

import { useTerrainRender } from '@/lib/hooks/terrain/render/useTerrainRender';
import { useTerrainViewport } from '@/lib/hooks/terrain/render/useTerrainViewport';
import { type TerrainSaveMount, useTerrainSession } from '@/lib/hooks/terrain/save/useTerrainSession';
import { releaseSwatches } from '@/lib/utils/canvas/terrain/preview/swatch-press';
import { createMaskSet, type MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainMode, TerrainOwnerRef, TerrainScene } from '@/types/maps/terrain';

const MASK_LONGEST_EDGE = 1024;

export interface TerrainToolMount extends TerrainSaveMount {
    extraTools?: TerrainToolDef[];
    coreTools?: CoreTerrainTool[];
    initialTool?: string;
    stampTypes?: readonly string[];
}

interface Args {
    owner?: TerrainOwnerRef;
    mode: TerrainMode;
    initialScene: TerrainScene;
    initialMasks?: MaskSet;
    mount?: TerrainToolMount;
    onClose(): void;
}

function emptyMasks(mode: TerrainMode, { size, materials }: TerrainScene): MaskSet {
    const count = Math.max(1, Math.ceil(materials.length / 4));

    if (mode === 'battle') return createMaskSet(size.w, size.h, count);

    const k = Math.min(1, MASK_LONGEST_EDGE / Math.max(size.w, size.h));

    return createMaskSet(Math.max(1, Math.round(size.w * k)), Math.max(1, Math.round(size.h * k)), count);
}

function firstTool(mount?: TerrainToolMount) {
    const core = mount?.coreTools ?? CORE_TOOLS;

    return mount?.initialTool ?? (core.includes('material') ? 'material' : (core[0] ?? mount?.extraTools?.[0]?.id));
}

/** The editor without its screen: drawing, edits, view, saving and the ways out, tied together. */
export function useTerrainWorkbench({ owner, mode, initialScene, initialMasks, mount, onClose }: Args) {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    const [masks] = useState(() => initialMasks ?? emptyMasks(mode, initialScene));

    const { renderer, noWebgl, contextLost, loading, drawView, redraw, settle, syncScene, showStamps } = useTerrainRender(
        canvasRef,
        masks
    );

    const editor = useTerrainEditor({
        scene: initialScene,
        masks,
        mode,
        extraTools: mount?.extraTools,
        initialTool: firstTool(mount),
        stampTypes: mount?.stampTypes,
        onMasksChanged: (dirty, touched) => redraw(initialScene, dirty, false, false, touched),
        onStampsChanged: showStamps,
        groundOf: (p) => renderer?.groundPoint(p) ?? p,
    });

    const { sceneDraft } = editor;

    const stroke = useActiveStroke(editor.pointer, settle);

    const viewport = useTerrainViewport({
        canvasRef,
        scene: sceneDraft.size,
        onChange: drawView,
        strokeActive: stroke.active,
    });

    const session = useTerrainSession({
        owner: owner ?? null,
        editor,
        renderer,
        mount,
        on: {
            start: () => {
                stroke.finish();
                editor.pointer.hover(null);
            },
            baked: viewport.refresh,
            close: onClose,
        },
    });

    const { busy, unsaved } = session;

    useEffect(() => syncScene(sceneDraft), [sceneDraft, syncScene]);

    useEffect(() => releaseSwatches, []);

    const requestClose = useTerrainExit({
        dirty: editor.dirty,
        unsaved: unsaved && !noWebgl,
        busy,
        close: onClose,
    });

    return {
        canvasRef,
        editor,
        viewport,
        session,
        // a bake draws with the textures of the editor: before they are there it would be a blank picture
        bakeFailed: session.phase === 'error' && !loading,
        noWebgl,
        contextLost,
        loading,
        pointer: {
            down: (p: TerrainPoint) => {
                if (!busy && !contextLost) stroke.down(p);
            },
            move: stroke.move,
            up: stroke.up,
            cancel: stroke.cancel,
            hover: (p: TerrainPoint | null) => {
                if (!busy) editor.pointer.hover(p);
            },
        },
        history: {
            canUndo: editor.canUndo,
            canRedo: editor.canRedo,
            undo: () => {
                stroke.finish();
                editor.undo();
                settle();
            },
            redo: () => {
                stroke.finish();
                editor.redo();
                settle();
            },
        },
        requestClose,
    };
}

export type TerrainWorkbench = ReturnType<typeof useTerrainWorkbench>;
