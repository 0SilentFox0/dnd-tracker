import type { ComponentType } from 'react';

import type { DirtyRect } from '@/lib/utils/terrain/mask/brush';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { MaterialId, TerrainScene } from '@/types/maps/terrain';

export const MAX_TERRAIN_MATERIALS = 16;

export type CoreTerrainTool = 'material' | 'stamp' | 'eraser';

export const CORE_TOOLS: readonly CoreTerrainTool[] = ['material', 'stamp', 'eraser'];

export type TerrainPointerPhase = 'down' | 'move' | 'up';

export interface TerrainPoint {
    x: number;
    y: number;
    /** Alt was held for this pointer event. */
    alt?: boolean;
}

export const TOOL_GROUPS = ['terrain', 'objects', 'lines', 'atmosphere', 'text', 'erase'] as const;

export type ToolGroup = (typeof TOOL_GROUPS)[number];

export interface TerrainToolDef {
    id: string;
    icon: ComponentType<{
        className?: string;
        'aria-hidden'?: boolean | 'true' | 'false';
    }>;
    hotkey: string;
    labelKey: string;
    group: ToolGroup;
    /** Translation key (terrain namespace) of the one-line description shown in the tool panel header. */
    hintKey?: string;
    onPointer: (
        phase: TerrainPointerPhase,
        point: TerrainPoint,
        api: TerrainEditorApi,
    ) => void;
    onHover?: (point: TerrainPoint | null, api: TerrainEditorApi) => void;
    /** Brush ring for this tool: radius in scene units; null hides it. */
    cursor?: (api: TerrainEditorApi) => { size: number; dashed: boolean } | null;
}

export interface TerrainEditorApi {
    /** Current draft; always fresh, also inside pointer handlers. */
    readonly scene: TerrainScene;
    readonly maskSet: MaskSet;
    readonly tool: string;
    /** Activates another tool, e.g. a palette pick switching to the placing tool. */
    setTool: (id: string) => void;
    /** Maps a screen-space cursor point to the ground under it (oblique relief); identity otherwise. */
    ground?: (p: TerrainPoint) => TerrainPoint;
    /**
     * Merges `patch` into the draft and, unless `undoable: false`, records one undo step.
     * `before` overrides the recorded "before" so a multi-commit stroke undoes as one step.
     * While the pointer is down a stamps-only patch without an undo step is drawn at once and rendered on release.
     */
    updateScene: (patch: Partial<TerrainScene>, opts?: { undoable?: boolean; before?: Partial<TerrainScene> }) => void;
    /** Index of `id` in `scene.materials`, appending it (and a mask if needed); -1 when all 16 slots are taken. */
    ensureMaterial: (id: MaterialId) => number;
    /**
     * Undoable direct mask writes for mode tools. `write(area, fn)` snapshots the tiles under `area`
     * (all masks, or `masks`), runs `fn(maskSet)` which mutates masks, marks them dirty for saving and
     * redraws. `commit()` records ONE undo step for everything written since `beginMaskEdit`.
     */
    beginMaskEdit: () => MaskEdit;
}

export interface MaskEdit {
    write: (area: DirtyRect, fn: (set: MaskSet) => DirtyRect | null | void, masks?: number[]) => void;
    commit: () => void;
}

export interface TerrainBrush {
    size: number;
    softness: number;
    density: number;
}
