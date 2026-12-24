import { useRef, useState } from 'react';

import { MAX_TERRAIN_MATERIALS } from './editor-types';

import { growMaskSet, type MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { MaterialId, TerrainScene } from '@/types/terrain';

/** The edited scene with its masks, and what has changed in them since the last save. */
export function useTerrainDraft(scene: TerrainScene, masks: MaskSet) {
    const [sceneDraft, setSceneState] = useState(scene);

    const sceneRef = useRef(sceneDraft);

    const [maskSet] = useState(masks);

    const [dirtyMasks] = useState(() => new Set<number>());

    const revision = useRef(0);

    const [dirty, setDirty] = useState(false);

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
        setDirty(true);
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
        /** Clears `dirty` unless something changed after the saved revision. */
        markSaved: (saved: number) => setDirty(revision.current !== saved),
    };
}

export type TerrainDraft = ReturnType<typeof useTerrainDraft>;
