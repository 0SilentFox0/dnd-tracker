'use client';

import { useRef, useState } from 'react';

import type { MaskEdit, TerrainBrush, TerrainEditorApi, TerrainPoint, TerrainPointerPhase, TerrainToolDef } from './editor-types';
import { MAX_TERRAIN_MATERIALS } from './editor-types';

import { materialsFor } from '@/lib/constants/terrain';
import { STAMP_CATALOG } from '@/lib/constants/terrain/stamps';
import { clamp } from '@/lib/utils/common/clamp';
import { createHistory } from '@/lib/utils/terrain/history';
import {
    type Dab,
    type DirtyRect,
    paintDab,
    strokeDabs,
    unionRects,
} from '@/lib/utils/terrain/mask/brush';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import {
    applyDiff,
    finishPatch,
    snapshotTiles,
    TILE,
    type TilePatchEntry,
} from '@/lib/utils/terrain/mask/tiles';
import { scatterStamps } from '@/lib/utils/terrain/stamps';
import type {
    MaterialId,
    StampType,
    TerrainMode,
    TerrainScene,
} from '@/types/terrain';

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

const MIN_STAMP_GAP = 0.6;

const tileKeyOf = (mask: number, tx: number, ty: number) => `${mask}:${tx}:${ty}`;

const tileKey = (e: TilePatchEntry) => tileKeyOf(e.mask, e.tx, e.ty);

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

    const revision = useRef(0);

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
        revision.current++;
        sceneRef.current = next;
        setSceneState(next);
    };

    const touchMask = (mask: number) => {
        revision.current++;
        dirtyMasks.add(mask);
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

    const paintAt = (dab: Dab, target: number | 'all', touchedNow: Set<number>): DirtyRect | null => {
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
                for (const entry of snapshotTiles(maskSet, area, touched, (m, tx, ty) => state.tiles.has(tileKeyOf(m, tx, ty)))) {
                    const key = tileKey(entry);

                    if (!state.tiles.has(key)) state.tiles.set(key, entry);
                }
            }

            rect = unionRects(
                rect,
                paintDab(maskSet, index, dab, target === 'all' ? 'erase' : 'paint')
            );

            for (const m of touched) {
                touchMask(m);
                touchedNow.add(m);
            }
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

        const touchedNow = new Set<number>();

        for (const dab of dabs) rect = unionRects(rect, paintAt(dab, target, touchedNow));

        if (rect) onMasksChanged?.(rect, [...touchedNow]);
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

                for (const entry of snapshotTiles(maskSet, area, touched, (m, tx, ty) => tiles.has(tileKeyOf(m, tx, ty)))) {
                    const key = tileKey(entry);

                    if (!tiles.has(key)) tiles.set(key, entry);
                }

                const rect = fn(maskSet) ?? area;

                for (const m of touched) touchMask(m);

                onMasksChanged?.(rect, touched);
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

            let rect: DirtyRect | null = null;

            for (const { mask, tx, ty } of entry.diff) {
                touchMask(mask);
                rect = unionRects(rect, {
                    x0: tx * TILE,
                    y0: ty * TILE,
                    x1: (tx + 1) * TILE,
                    y1: (ty + 1) * TILE,
                });
            }

            onMasksChanged?.(rect, [...new Set(entry.diff.map((t) => t.mask))]);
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
        /** Grows with every scene or mask change; equal values mean nothing changed in between. */
        revision: () => revision.current,
        /** Clears `dirty` unless something changed after the saved revision. */
        markSaved: (saved: number) => setDirty(revision.current !== saved),
    };
}
