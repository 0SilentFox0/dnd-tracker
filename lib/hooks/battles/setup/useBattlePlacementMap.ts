'use client';

import { useMemo } from 'react';

import type { BattleLibraryMap } from './useBattleLibraryMap';

import { useBattleMap, useBattleMapTiles } from '@/lib/hooks/battle-maps';
import {
    decodeTileLayers,
    hasTileChunks,
    TILE_PROPERTIES,
} from '@/lib/utils/battle/tiles/decode-layers';
import { deriveTileCells } from '@/lib/utils/battle/tiles/derive';
import type { BattleMapConfig } from '@/types/battle-grid';

export interface PlacementTiles {
    mapId: string;
    version: number;
    chunks: ReturnType<typeof decodeTileLayers>;
}

export function useBattlePlacementMap({
    campaignId,
    library,
    own,
    initialMap,
    linkedVersion,
    enabled = true,
}: {
    campaignId: string;
    library: Pick<BattleLibraryMap, 'selectedId' | 'isLinked'>;
    own: BattleMapConfig | null;
    initialMap: BattleMapConfig | null | undefined;
    linkedVersion?: number;
    /** fetches only while the placement tab is (or was) open */
    enabled?: boolean;
}): { map: BattleMapConfig | null; tiles: PlacementTiles | null } {
    const { selectedId, isLinked } = library;

    const useInitial = !!selectedId && isLinked && !!initialMap;

    const fetchId = selectedId && !useInitial && enabled ? selectedId : null;

    const { data } = useBattleMap(campaignId, fetchId ?? '', fetchId !== null);

    const tileMapId = selectedId && enabled ? selectedId : undefined;

    const { data: tileData } = useBattleMapTiles(
        campaignId,
        tileMapId,
        useInitial ? linkedVersion : undefined,
        tileMapId !== undefined
    );

    const base = useMemo(() => {
        if (!selectedId) return own;

        if (useInitial) return initialMap ?? null;

        if (!data || data.id !== selectedId) return null;

        return { ...data.map, walls: data.walls, bars: data.bars };
    }, [selectedId, useInitial, initialMap, data, own]);

    return useMemo(() => {
        if (!selectedId || !base || !tileData)
            return { map: base, tiles: null };

        const chunks = decodeTileLayers(tileData.chunks);

        if (!hasTileChunks(chunks)) return { map: base, tiles: null };

        const { blocked } = deriveTileCells(
            {
                chunks,
                cols: base.cols,
                rows: base.rows,
                version: tileData.version,
            },
            TILE_PROPERTIES
        );

        return {
            map: blocked.size
                ? {
                      ...base,
                      blocked: [
                          ...new Set([...(base.blocked ?? []), ...blocked]),
                      ],
                  }
                : base,
            tiles: { mapId: selectedId, version: tileData.version, chunks },
        };
    }, [selectedId, base, tileData]);
}
