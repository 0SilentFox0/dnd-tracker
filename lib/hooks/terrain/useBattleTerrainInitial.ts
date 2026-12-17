'use client';

import { useMemo } from 'react';

import { useTerrainScene } from './useTerrainScene';

import { useMapArt } from '@/lib/hooks/battle-maps';
import { CELL_PX, fromMapArtScene } from '@/lib/utils/terrain/convert/from-map-art';
import { createMaskSet, type MaskSet } from '@/lib/utils/terrain/mask/layers';
import { emptyScene } from '@/lib/utils/terrain/scene';
import type { GridKind } from '@/types/battle-grid';
import type { TerrainScene } from '@/types/terrain';

interface Dims {
    cols: number;
    rows: number;
    grid: GridKind;
}

export interface BattleTerrainInitial {
    ready: boolean;
    error: boolean;
    scene: TerrainScene | null;
    masks: MaskSet | undefined;
    source: 'terrain' | 'converted' | 'empty';
}

export function useBattleTerrainInitial(
    campaignId: string,
    mapId: string,
    dims: Dims
): BattleTerrainInitial {
    const terrain = useTerrainScene({ kind: 'battle', campaignId, mapId });

    const art = useMapArt(campaignId, mapId);

    const { cols, rows, grid } = dims;

    const map = useMemo(() => ({ cols, rows, grid }), [cols, rows, grid]);

    const saved = terrain.record?.scene ?? null;

    const needsMasks = !!saved && saved.materials.length > 0;

    const error = needsMasks && terrain.masksError;

    const ready =
        !terrain.isLoading &&
        (saved !== null || !art.isLoading) &&
        (!needsMasks || terrain.masks !== null);

    return useMemo(() => {
        if (!ready) return { ready, error, scene: null, masks: undefined, source: 'empty' as const };

        if (saved) return { ready, error, scene: saved, masks: terrain.masks ?? undefined, source: 'terrain' as const };

        const legacy = art.data?.scene;

        if (legacy) {
            const converted = fromMapArtScene(legacy, map);

            return { ready, error, scene: converted.scene, masks: converted.masks, source: 'converted' as const };
        }

        const scene = emptyScene('battle', { w: map.cols * CELL_PX, h: map.rows * CELL_PX }, 'color', 1, 'grass');

        return { ready, error, scene, masks: createMaskSet(scene.size.w, scene.size.h, 1), source: 'empty' as const };
    }, [ready, error, saved, terrain.masks, art.data?.scene, map]);
}
