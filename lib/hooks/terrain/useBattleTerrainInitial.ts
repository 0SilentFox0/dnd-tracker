'use client';

import { useMemo } from 'react';

import { useTerrainScene } from './useTerrainScene';

import { useMapArt } from '@/lib/hooks/battle-maps';
import { fromMapArtScene } from '@/lib/utils/terrain/convert/from-map-art';
import { createMaskSet, type MaskSet } from '@/lib/utils/terrain/mask/layers';
import { emptyScene } from '@/lib/utils/terrain/scene';
import type { GridKind } from '@/types/battle-grid';
import type { TerrainScene } from '@/types/terrain';

const CELL_PX = 16;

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
            const converted = fromMapArtScene(legacy, dims);

            return { ready, error, scene: converted.scene, masks: converted.masks, source: 'converted' as const };
        }

        const scene = emptyScene('battle', { w: dims.cols * CELL_PX, h: dims.rows * CELL_PX }, 'color', 1, 'grass');

        return { ready, error, scene, masks: createMaskSet(scene.size.w, scene.size.h, 1), source: 'empty' as const };
        // dims fields are primitives; the memo must not rerun on a fresh object identity
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ready, error, saved, terrain.masks, art.data?.scene, dims.cols, dims.rows, dims.grid]);
}
