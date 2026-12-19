'use client';

import { type ComponentType, useRef, useState } from 'react';

import { materialsFor } from '@/lib/constants/terrain';
import { STAMP_CATALOG } from '@/lib/constants/terrain/stamps';
import { clamp } from '@/lib/utils/common/clamp';
import { createHistory } from '@/lib/utils/terrain/history';
import {
    type Dab,
    type DirtyRect,
    paintDab,
    strokeDabs,
} from '@/lib/utils/terrain/mask/brush';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import {
    applyDiff,
    finishPatch,
    snapshotTiles,
    type TilePatchEntry,
} from '@/lib/utils/terrain/mask/tiles';
import { scatterStamps } from '@/lib/utils/terrain/stamps';
import type {
    MaterialId,
    StampType,
    TerrainMode,
    TerrainScene,
} from '@/types/terrain';

export const MAX_TERRAIN_MATERIALS = 16;

export type CoreTerrainTool = 'material' | 'stamp' | 'eraser';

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

interface Args {
    scene: TerrainScene;
    masks: MaskSet;
    mode: TerrainMode;
    extraTools?: TerrainToolDef[];
    initialTool?: string;
    stampTypes?: readonly string[];
    onMasksChanged?: (dirty?: DirtyRect | null) => void;
    groundOf?: (p: TerrainPoint) => TerrainPoint;
}

const MIN_STAMP_GAP = 0.6;

const unionRect = (a: DirtyRect | null, b: DirtyRect | null): DirtyRect | null =>
    !a
        ? b
        : !b
          ? a
          : {
                x0: Math.min(a.x0, b.x0),
                y0: Math.min(a.y0, b.y0),
                x1: Math.max(a.x1, b.x1),
                y1: Math.max(a.y1, b.y1),
            };

const tileKey = (e: TilePatchEntry) => `${e.mask}:${e.tx}:${e.ty}`;

// Pointer coordinates are in scene units; the mask may be a scaled-down copy of the scene.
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
    const [sceneDraft, setSceneState] = useState(scene);

    const sceneRef = useRef(sceneDraft);

    const [maskSet] = useState(masks);

    const [history] = useState(() => createHistory());

    const [dirtyMasks] = useState(() => new Set<number>());

    const [, bump] = useState(0);

    const [tool, setTool] = useState<string>(initialTool);

    const [brush, setBrush] = useState<TerrainBrush>({
        size: Math.max(4, Math.round(scene.size.w / 40)),
        softness: 0.5,
        density: 0.5,
    });

    const [material, setMaterialId] = useState<MaterialId>(
        () =>
            materialsFor(mode).find((m) => m.id !== scene.base)?.id ?? scene.base
    );

    const [materialErase, setMaterialErase] = useState(false);

    const [stampType, setStampType] = useState<StampType>(
        () =>
            Object.keys(STAMP_CATALOG[scene.style]).find((type) => !stampTypes || stampTypes.includes(type)) ?? ''
    );

    const stroke = useRef<{
        last: TerrainPoint;
        tiles: Map<string, TilePatchEntry>;
        stampsBefore: TerrainScene['stamps'];
        counter: number;
    } | null>(null);

    const [dirty, setDirty] = useState(false);

    const commitScene = (next: TerrainScene) => {
        sceneRef.current = next;
        setSceneState(next);
    };

    const markChanged = () => {
        setDirty(true);
        bump((n) => n + 1);
    };

    const materialIndex = (id: MaterialId): number => {
        const current = sceneRef.current;

        const found = current.materials.indexOf(id);

        if (found >= 0) return found;

        if (current.materials.length >= MAX_TERRAIN_MATERIALS) return -1;

        const index = current.materials.length;

        if (current.fx.some((f) => f.mask * 4 + f.channel === index)) return -1;

        while (maskSet.data.length <= index >> 2) {
            maskSet.data.push(new Uint8ClampedArray(maskSet.w * maskSet.h * 4));
        }

        commitScene({ ...current, materials: [...current.materials, id] });

        return index;
    };

    const setMaterial = (id: MaterialId) => {
        if (
            !sceneRef.current.materials.includes(id) &&
            sceneRef.current.materials.length >= MAX_TERRAIN_MATERIALS
        )
            return;

        setMaterialId(id);
    };

    const scale = masks.w / scene.size.w;

    const dabAt = (p: TerrainPoint): Dab => ({
        x: p.x * scale,
        y: p.y * scale,
        radius: brush.size * scale,
        softness: brush.softness,
        strength: 1,
    });

    const paintAt = (dab: Dab, target: number | 'all'): DirtyRect | null => {
        const indices =
            target === 'all'
                ? sceneRef.current.materials.map((_, i) => i)
                : [target];

        const state = stroke.current;

        let rect: DirtyRect | null = null;

        const r = Math.ceil(dab.radius) + 1;

        const area: DirtyRect = {
            x0: Math.floor(dab.x - r),
            y0: Math.floor(dab.y - r),
            x1: Math.ceil(dab.x + r) + 1,
            y1: Math.ceil(dab.y + r) + 1,
        };

        for (const index of indices) {
            const touched =
                target === 'all'
                    ? [index >> 2]
                    : Array.from(
                          { length: maskSet.data.length - (index >> 2) },
                          (_, k) => (index >> 2) + k
                      );

            if (state) {
                for (const entry of snapshotTiles(maskSet, area, touched)) {
                    const key = tileKey(entry);

                    if (!state.tiles.has(key)) state.tiles.set(key, entry);
                }
            }

            rect = unionRect(
                rect,
                paintDab(maskSet, index, dab, target === 'all' ? 'erase' : 'paint')
            );

            for (const m of touched) dirtyMasks.add(m);
        }

        return rect;
    };

    const stampAt = (p: TerrainPoint) => {
        const state = stroke.current;

        if (!state || !stampType) return;

        const current = sceneRef.current;

        const added = scatterStamps({
            style: current.style,
            type: stampType,
            center: p,
            radius: brush.size,
            density: brush.density,
            existing: current.stamps,
            seed: current.seed + state.counter++,
            minGap: MIN_STAMP_GAP,
            size: current.size,
        });

        if (added.length > 0)
            commitScene({ ...current, stamps: [...current.stamps, ...added] });
    };

    const applyMaskTool = (from: TerrainPoint, to: TerrainPoint, first: boolean) => {
        const erasing = tool === 'eraser' || (tool === 'material' && (materialErase || !!to.alt));

        const target = erasing ? 'all' : materialIndex(material);

        if (target === -1) return;

        const dabs = first ? [dabAt(to)] : strokeDabs(dabAt(from), dabAt(to), dabAt(to));

        let rect: DirtyRect | null = null;

        for (const dab of dabs) rect = unionRect(rect, paintAt(dab, target));

        if (rect) onMasksChanged?.(rect);
    };

    const updateScene: TerrainEditorApi['updateScene'] = (patch, opts) => {
        const current = sceneRef.current;

        const before: Partial<TerrainScene> = {};

        for (const key of Object.keys(patch) as (keyof TerrainScene)[])
            Object.assign(before, { [key]: current[key] });

        commitScene({ ...current, ...patch });

        if (opts?.undoable !== false)
            history.push({ kind: 'scene', before: opts?.before ?? before, after: patch });

        markChanged();
    };

    const beginMaskEdit = (): MaskEdit => {
        const tiles = new Map<string, TilePatchEntry>();

        return {
            write(area, fn, masks) {
                const touched = masks ?? maskSet.data.map((_, i) => i);

                while (maskSet.data.length <= Math.max(-1, ...touched)) {
                    maskSet.data.push(new Uint8ClampedArray(maskSet.w * maskSet.h * 4));
                }

                for (const entry of snapshotTiles(maskSet, area, touched)) {
                    const key = tileKey(entry);

                    if (!tiles.has(key)) tiles.set(key, entry);
                }

                const rect = fn(maskSet) ?? area;

                for (const m of touched) dirtyMasks.add(m);

                onMasksChanged?.(rect);
            },
            commit() {
                const diff = finishPatch(maskSet, [...tiles.values()]);

                tiles.clear();

                if (diff.length === 0) return;

                history.push({ kind: 'mask', diff });
                markChanged();
            },
        };
    };

    const api: TerrainEditorApi = {
        get scene() {
            return sceneRef.current;
        },
        maskSet,
        tool,
        setTool,
        ground: groundOf,
        updateScene,
        ensureMaterial: materialIndex,
        beginMaskEdit,
    };

    const forwardToCustom = (phase: TerrainPointerPhase, p: TerrainPoint) => {
        const custom = extraTools.find((t) => t.id === tool);

        custom?.onPointer(phase, p, api);

        return !!custom;
    };

    const down = (p: TerrainPoint) => {
        if (forwardToCustom('down', p)) return;

        stroke.current = {
            last: p,
            tiles: new Map(),
            stampsBefore: sceneRef.current.stamps,
            counter: 0,
        };

        if (tool === 'stamp') stampAt(p);
        else applyMaskTool(p, p, true);
    };

    const move = (p: TerrainPoint) => {
        if (forwardToCustom('move', p)) return;

        const state = stroke.current;

        if (!state) return;

        if (tool === 'stamp') stampAt(p);
        else applyMaskTool(state.last, p, false);

        state.last = p;
    };

    const up = (p: TerrainPoint) => {
        if (forwardToCustom('up', p)) return;

        const state = stroke.current;

        stroke.current = null;

        if (!state) return;

        if (tool === 'stamp') {
            if (sceneRef.current.stamps !== state.stampsBefore) {
                history.push({
                    kind: 'scene',
                    before: { stamps: state.stampsBefore },
                    after: { stamps: sceneRef.current.stamps },
                });
                markChanged();
            }

            return;
        }

        const diff = finishPatch(maskSet, [...state.tiles.values()]);

        if (diff.length > 0) {
            history.push({ kind: 'mask', diff });
            markChanged();
        }
    };

    const hover = (p: TerrainPoint | null) => {
        extraTools.find((t) => t.id === tool)?.onHover?.(p, api);
    };

    const replay = (dir: 'undo' | 'redo') => {
        const entry = dir === 'undo' ? history.undo() : history.redo();

        if (!entry) return;

        if (entry.kind === 'mask') {
            applyDiff(maskSet, entry.diff, dir);

            for (const t of entry.diff) dirtyMasks.add(t.mask);

            onMasksChanged?.();
        } else {
            commitScene({
                ...sceneRef.current,
                ...(dir === 'undo' ? entry.before : entry.after),
            });
        }

        markChanged();
    };

    return {
        tool,
        setTool,
        brush,
        setBrush: (patch: Partial<TerrainBrush>) =>
            setBrush((b) => ({
                size: clamp(patch.size ?? b.size, 1, scene.size.w),
                softness: clamp(patch.softness ?? b.softness, 0, 1),
                density: clamp(patch.density ?? b.density, 0, 1),
            })),
        material,
        setMaterial,
        materialErase,
        setMaterialErase,
        stampType,
        setStampType,
        pointer: { down, move, up, hover },
        undo: () => replay('undo'),
        redo: () => replay('redo'),
        canUndo: history.canUndo,
        canRedo: history.canRedo,
        dirty,
        api,
        sceneDraft,
        maskSet,
        dirtyMasks,
    };
}
