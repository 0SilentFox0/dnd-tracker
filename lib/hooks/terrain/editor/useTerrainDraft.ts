import { useRef, useState } from 'react';

import { MAX_TERRAIN_MATERIALS } from './types';

import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import { createHistory } from '@/lib/utils/terrain/history';
import { growMaskSet, type MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { MaterialId, TerrainScene } from '@/types/maps/terrain';

export interface SavePoint {
    revision: number;
    scene: TerrainScene;
    /** Null while a stroke is drawn: its pixels belong to no step yet. */
    mask: number | null;
}

// a material appended for a stroke that was taken back has no pixels once the mask marks agree
function sameScene(now: TerrainScene, saved: TerrainScene): boolean {
    const materials = now.materials.slice(0, saved.materials.length);

    return jsonEqual({ ...now, materials }, saved);
}

/** The edited scene with its masks, and what has changed in them since the last save. */
export function useTerrainDraft(scene: TerrainScene, masks: MaskSet) {
    const [sceneDraft, setSceneState] = useState(scene);

    const sceneRef = useRef(sceneDraft);

    const [maskSet] = useState(masks);

    const [dirtyMasks] = useState(() => new Set<number>());

    const revision = useRef(0);

    const [dirty, setDirty] = useState(false);

    const [history] = useState(() => createHistory());

    /** What the store holds; null when that is not known. */
    const saved = useRef<SavePoint | null>({ revision: 0, scene, mask: 0 });

    const differs = () =>
        !saved.current || saved.current.mask !== history.maskMark() || !sameScene(sceneRef.current, saved.current.scene);

    const [, bump] = useState(0);

    /** React still shows the scene before the stroke. */
    const ahead = useRef(false);

    const replace = (next: TerrainScene) => {
        revision.current++;
        sceneRef.current = next;
    };

    const commitScene = (next: TerrainScene) => {
        replace(next);
        ahead.current = false;
        setSceneState(next);
    };

    const markChanged = () => {
        setDirty(differs());
        bump((n) => n + 1);
    };

    return {
        sceneDraft,
        maskSet,
        dirtyMasks,
        dirty,
        /** Always fresh, also inside pointer handlers. */
        current: () => sceneRef.current,
        commitScene,
        /** A step inside a stroke: `current` has it at once, React waits for `catchUp`. */
        stageScene: (next: TerrainScene) => {
            replace(next);
            ahead.current = true;
        },
        catchUp: () => {
            if (!ahead.current) return;

            ahead.current = false;
            setSceneState(sceneRef.current);
            markChanged();
        },
        touchMask: (mask: number) => {
            revision.current++;
            dirtyMasks.add(mask);
        },
        markChanged,
        /** Index of `id` in the scene, appending it with a mask if needed; -1 when no slot is left. */
        ensureMaterial: (id: MaterialId): number => {
            const current = sceneRef.current;

            const found = current.materials.indexOf(id);

            if (found >= 0) return found;

            if (current.materials.length >= MAX_TERRAIN_MATERIALS) return -1;

            const index = current.materials.length;

            if (current.fx.some((f) => f.mask * 4 + f.channel === index)) return -1;

            growMaskSet(maskSet, (index >> 2) + 1);
            commitScene({ ...current, materials: [...current.materials, id] });

            return index;
        },
        /** Grows with every scene or mask change; equal values mean nothing changed in between. */
        revision: () => revision.current,
        history,
        savePoint: (midStroke: boolean): SavePoint => ({
            revision: revision.current,
            scene: sceneRef.current,
            mask: midStroke ? null : history.maskMark(),
        }),
        /** `dirty` stays only for what differs from the saved point. */
        markSaved: (point: SavePoint) => {
            saved.current = point;
            setDirty(revision.current !== point.revision && differs());
        },
        /** After a save that did not answer "saved": what is stored is not known. */
        forgetSaved: () => {
            saved.current = null;
            setDirty(true);
        },
    };
}

export type TerrainDraft = ReturnType<typeof useTerrainDraft>;
