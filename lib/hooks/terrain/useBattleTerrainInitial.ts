'use client';

import { useState } from 'react';
import { type QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';

import { terrainKeys } from './keys';

import { getBattleMap, getMapArt } from '@/lib/api/battle-maps';
import { fetchMaskBlob, getTerrainScene } from '@/lib/api/terrain';
import { battleMapKeys } from '@/lib/hooks/battle-maps/keys';
import { gridOf } from '@/lib/utils/battle/grid/geometry';
import { loadMaskSet } from '@/lib/utils/canvas/terrain/bake/load-masks';
import { fitBattleScene } from '@/lib/utils/terrain/convert/fit-size';
import { fromMap } from '@/lib/utils/terrain/convert/from-map';
import { fromMapArtScene, mendTurns } from '@/lib/utils/terrain/convert/from-map-art';
import { createMaskSet, type MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { GridKind } from '@/types/battle/grid';
import type { TerrainScene } from '@/types/maps/terrain';

interface Args {
    campaignId: string;
    mapId: string;
    /** Replaces the stored scene; only the stored version is read. */
    generated?: { scene: TerrainScene; masks: MaskSet };
}

export interface BattleTerrainInitial {
    scene: TerrainScene;
    masks: MaskSet;
    sceneVersion: number;
    grid: GridKind;
    /** The map the scene was opened on; `own` means it already has painted terrain, which has a version of its own. */
    map: { version: number; own: boolean };
    /** Worth saving before any edit: converted, generated, mended or fitted to a new size. */
    startDirty: boolean;
    /** The stored scene is newer than the picture of the map. */
    bakePending: boolean;
}

async function loadInitial(queryClient: QueryClient, { campaignId, mapId, generated }: Args): Promise<BattleTerrainInitial> {
    // the map is read before the scene and the art: a change in between is a conflict at the save, not a silent loss
    const full = await queryClient.fetchQuery({
        queryKey: battleMapKeys.detail(campaignId, mapId),
        queryFn: () => getBattleMap(campaignId, mapId),
        staleTime: 0,
    });

    const { scene: saved, sceneVersion, bakedSceneVersion } = await getTerrainScene({ kind: 'battle', campaignId, mapId });

    const grid = gridOf(full.map);

    const dims = { cols: full.map.cols, rows: full.map.rows, grid };

    const map = { version: full.version, own: !!saved };

    if (generated)
        return { scene: generated.scene, masks: generated.masks, sceneVersion, grid, map, startDirty: true, bakePending: false };

    if (saved) {
        const stored = saved.materials.length > 0 ? await loadMaskSet(saved.masks, fetchMaskBlob) : null;

        const mended = mendTurns(saved);

        const { scene, masks, resized } = fitBattleScene(
            { scene: mended, masks: stored ?? createMaskSet(saved.size.w, saved.size.h, 1) },
            dims
        );

        const startDirty = resized || mended !== saved;

        return { scene, masks, sceneVersion, grid, map, startDirty, bakePending: !startDirty && bakedSceneVersion !== sceneVersion };
    }

    const { scene: art } = await getMapArt(campaignId, mapId);

    const opened = art
        ? fromMapArtScene(art, dims)
        : fromMap({ ...full.map, walls: full.walls, bars: full.bars }, dims);

    // saving a bare map without a single stroke would only swap its picture for grass
    return { ...opened, sceneVersion, grid, map, startDirty: !!art, bakePending: false };
}

/**
 * What one editing session starts from: loaded once per mounted editor under its own key, so a save never reloads it
 * and the next opening never sees a cached scene.
 */
export function useBattleTerrainInitial(args: Args) {
    const queryClient = useQueryClient();

    const [session] = useState(() => crypto.randomUUID());

    const { data, isError, isFetching, refetch } = useQuery({
        queryKey: terrainKeys.session(session),
        queryFn: () => loadInitial(queryClient, args),
        staleTime: Infinity,
        gcTime: 0,
    });

    return { initial: data ?? null, error: isError && !isFetching, retry: () => void refetch() };
}
