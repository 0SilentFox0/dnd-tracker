import type { ReactNode } from 'react';

import type { CoreTerrainTool, TerrainEditorApi, TerrainSaveMount, TerrainToolDef } from '@/lib/hooks/terrain';

export type { TerrainSaveContext } from '@/lib/hooks/terrain';

export type WithEditorApi = ReactNode | ((api: TerrainEditorApi) => ReactNode);

/**
 * Extension surface for modes (world, location, battle, buildings); modes never patch the core.
 * - `extraTools[].onPointer(phase, point, api)`, `toolPanel`, `stylePanel` and `toolbarExtras` (node or render
 *   function) get the editor API: fresh `scene`, `maskSet`, active `tool`, and `updateScene`
 *   (records an undo step unless `undoable: false`).
 * - `battleSave` runs at save time with the current scene, masks and coverage; it must build its
 *   input from a fresh map version (the bake bumps `mapVersion`; query refetch is automatic).
 * - `overlay(api, view)` draws over the canvas (absolutely positioned, same box, `pointer-events: none`,
 *   re-rendered with the editor); `view.size` is the scene size, so an `<svg viewBox>` in scene units lines up;
 *   `view.scale` is CSS px per scene unit.
 * - `coreTools` limits the built-in tools (default all three); `initialTool` picks the first active tool;
 *   `stampTypes` limits the stamp tool to those catalog types.
 * - `sceneVersion` is the stored version of the opened scene; saves expect it, then the version of their own last save.
 * - `startDirty` enables Save before any edit (a generated scene that was never saved).
 * - `ensureOwner` creates the map on first save when the editor opens without `owner`.
 * - `onSaved` fires after each successful save, before the bake; `onClose` only after the bake and only when
 *   nothing changed since the save started.
 * - From the Save click to the end of the bake the editor is locked: no `onPointer`, `onHover` or `onKey` calls,
 *   and the panels and the ribbon are inert.
 */
export interface TerrainEditorMount extends TerrainSaveMount {
    /** Map name for the header; falls back to the generic editor title. */
    mapName?: string;
    toolbarExtras?: WithEditorApi;
    /** Left panel content for `api.tool`; the mode returns what the active tool needs. */
    toolPanel?: WithEditorApi;
    /** Whole-map style panel (right, closed by default, key Y); the button is hidden without it. */
    stylePanel?: WithEditorApi;
    overlay?: (api: TerrainEditorApi, view: { size: { w: number; h: number }; scale: number }) => ReactNode;
    /** Runs before the core keys; returning true swallows the key. */
    onKey?: (e: KeyboardEvent, api: TerrainEditorApi) => boolean;
    /** Overrides the default hotkeys of the core tools. */
    coreHotkeys?: Partial<Record<CoreTerrainTool, string>>;
    extraTools?: TerrainToolDef[];
    coreTools?: CoreTerrainTool[];
    initialTool?: string;
    stampTypes?: readonly string[];
    startDirty?: boolean;
}
