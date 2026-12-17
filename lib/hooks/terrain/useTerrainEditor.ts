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
}

export interface TerrainToolDef {
    id: string;
    icon: ComponentType<{
        className?: string;
        'aria-hidden'?: boolean | 'true' | 'false';
    }>;
    hotkey: string;
    labelKey: string;
    onPointer: (phase: TerrainPointerPhase, point: TerrainPoint) => void;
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
    onMasksChanged?: (dirty?: DirtyRect | null) => void;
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
    onMasksChanged,
}: Args) {
    const [sceneDraft, setSceneState] = useState(scene);

    const sceneRef = useRef(sceneDraft);

    const [maskSet] = useState(masks);

    const [history] = useState(() => createHistory());

    const [dirtyMasks] = useState(() => new Set<number>());

    const [, bump] = useState(0);

    const [tool, setTool] = useState<string>('material');

    const [brush, setBrush] = useState<TerrainBrush>({
        size: Math.max(4, Math.round(scene.size.w / 40)),
        softness: 0.5,
        density: 0.5,
    });

    const [material, setMaterialId] = useState<MaterialId>(
        () =>
            materialsFor(mode).find((m) => m.id !== scene.base)?.id ?? scene.base
    );

    const [stampType, setStampType] = useState<StampType>(
        () => Object.keys(STAMP_CATALOG[scene.style])[0] ?? ''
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

        for (const index of indices) {
            const r = Math.ceil(dab.radius) + 1;

            const area: DirtyRect = {
                x0: Math.floor(dab.x - r),
                y0: Math.floor(dab.y - r),
                x1: Math.ceil(dab.x + r) + 1,
                y1: Math.ceil(dab.y + r) + 1,
            };

            if (state) {
                for (const entry of snapshotTiles(maskSet, area, [index >> 2])) {
                    const key = tileKey(entry);

                    if (!state.tiles.has(key)) state.tiles.set(key, entry);
                }
            }

            rect = unionRect(
                rect,
                paintDab(maskSet, index, dab, target === 'all' ? 'erase' : 'paint')
            );

            dirtyMasks.add(index >> 2);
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
        });

        if (added.length > 0)
            commitScene({ ...current, stamps: [...current.stamps, ...added] });
    };

    const applyMaskTool = (from: TerrainPoint, to: TerrainPoint, first: boolean) => {
        const target = tool === 'eraser' ? 'all' : materialIndex(material);

        if (target === -1) return;

        const dabs = first ? [dabAt(to)] : strokeDabs(dabAt(from), dabAt(to), dabAt(to));

        let rect: DirtyRect | null = null;

        for (const dab of dabs) rect = unionRect(rect, paintAt(dab, target));

        if (rect) onMasksChanged?.(rect);
    };

    const down = (p: TerrainPoint) => {
        const custom = extraTools.find((t) => t.id === tool);

        if (custom) {
            custom.onPointer('down', p);

            return;
        }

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
        const custom = extraTools.find((t) => t.id === tool);

        if (custom) {
            custom.onPointer('move', p);

            return;
        }

        const state = stroke.current;

        if (!state) return;

        if (tool === 'stamp') stampAt(p);
        else applyMaskTool(state.last, p, false);

        state.last = p;
    };

    const up = (p: TerrainPoint) => {
        const custom = extraTools.find((t) => t.id === tool);

        if (custom) {
            custom.onPointer('up', p);

            return;
        }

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
        stampType,
        setStampType,
        pointer: { down, move, up },
        undo: () => replay('undo'),
        redo: () => replay('redo'),
        canUndo: history.canUndo,
        canRedo: history.canRedo,
        dirty,
        sceneDraft,
        maskSet,
        dirtyMasks,
    };
}
