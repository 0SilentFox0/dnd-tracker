'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';

import { terrainKeys } from './keys';

import { getMapArt } from '@/lib/api/battle-maps';
import { fetchMaskBlob, getTerrainScene } from '@/lib/api/terrain';
import { loadMaskSet } from '@/lib/utils/canvas/terrain/load-masks';
import { CELL_PX, fromMapArtScene } from '@/lib/utils/terrain/convert/from-map-art';
import { createMaskSet, type MaskSet } from '@/lib/utils/terrain/mask/layers';
import { emptyScene } from '@/lib/utils/terrain/scene';
import type { GridKind } from '@/types/battle-grid';
import type { TerrainScene } from '@/types/terrain';

interface Args {
    campaignId: string;
    mapId: string;
    dims: { cols: number; rows: number; grid: GridKind };
    /** Replaces the stored scene; only the stored version is read. */
    generated?: { scene: TerrainScene; masks: MaskSet };
}

export interface BattleTerrainInitial {
    scene: TerrainScene;
    masks: MaskSet | undefined;
    sceneVersion: number;
}

async function loadInitial({ campaignId, mapId, dims, generated }: Args): Promise<BattleTerrainInitial> {
    const { scene: saved, sceneVersion } = await getTerrainScene({ kind: 'battle', campaignId, mapId });

    if (generated) return { scene: generated.scene, masks: generated.masks, sceneVersion };

    if (saved) {
        const masks = saved.materials.length > 0 ? await loadMaskSet(saved.masks, fetchMaskBlob) : null;

        return { scene: saved, masks: masks ?? undefined, sceneVersion };
    }

    const { scene: legacy } = await getMapArt(campaignId, mapId);

    if (legacy) {
        const { scene, masks } = fromMapArtScene(legacy, dims);

        return { scene, masks, sceneVersion };
    }

    const scene = emptyScene('battle', { w: dims.cols * CELL_PX, h: dims.rows * CELL_PX }, 'color', 1, 'grass');

    return { scene, masks: createMaskSet(scene.size.w, scene.size.h, 1), sceneVersion };
}

/**
 * What one editing session starts from: loaded once per mounted editor under its own key, so a save never reloads it
 * and the next opening never sees a cached scene.
 */
export function useBattleTerrainInitial(args: Args) {
    const [session] = useState(() => crypto.randomUUID());

    const { data, isError } = useQuery({
        queryKey: terrainKeys.session(session),
        queryFn: () => loadInitial(args),
        staleTime: Infinity,
        gcTime: 0,
    });

    return { initial: data ?? null, error: isError };
}
