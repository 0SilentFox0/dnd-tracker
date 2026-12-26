'use client';

import { useMemo } from 'react';

import type { BattleLibraryMap } from './useBattleLibraryMap';

import { TILE_BY_ID } from '@/lib/constants/tilesets/catalog';
import { useBattleMap, useBattleMapTiles } from '@/lib/hooks/battle-maps';
import { hasMapMode } from '@/lib/utils/battle/modes';
import {
    decodeTileLayers,
    hasTileChunks,
} from '@/lib/utils/battle/tiles/decode-layers';
import { deriveTileCells } from '@/lib/utils/battle/tiles/derive';
import type { BattleMapConfig } from '@/types/battle/grid';

export interface PlacementTiles {
    mapId: string;
    version: number;
    chunks: ReturnType<typeof decodeTileLayers>;
}

/** A picked library map that has not loaded yet could still carry a map mode: no tab until it is known. */
export function placementTabShown(
    libraryPicked: boolean,
    map: BattleMapConfig | null
): boolean {
    return libraryPicked ? map !== null && !hasMapMode(map) : !hasMapMode(map);
}

export function useBattlePlacementMap({
    campaignId,
    library,
    own,
    initialMap,
    linkedVersion,
    zones,
    enabled = true,
}: {
    campaignId: string;
    library: Pick<BattleLibraryMap, 'selectedId' | 'isLinked'>;
    own: BattleMapConfig | null;
    initialMap: BattleMapConfig | null | undefined;
    linkedVersion?: number;
    /** form-state zones that replace whatever the library map carries */
    zones?: BattleMapConfig['startZones'];
    /** fetches only while the placement tab is (or was) open */
    enabled?: boolean;
}): {
    map: BattleMapConfig | null;
    tiles: PlacementTiles | null;
    ready: boolean;
} {
    const { selectedId, isLinked } = library;

    const useInitial = !!selectedId && isLinked && !!initialMap;

    const fetchId = selectedId && !useInitial ? selectedId : null;

    const { data } = useBattleMap(campaignId, fetchId ?? '', fetchId !== null);

    const tileMapId = selectedId && enabled ? selectedId : undefined;

    const { data: tileData, isLoading: tilesLoading } = useBattleMapTiles(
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

    const zoned = useMemo(() => {
        if (!selectedId || !base || base.startZones === zones) return base;

        const { startZones: _own, ...rest } = base;

        return zones ? { ...rest, startZones: zones } : rest;
    }, [selectedId, base, zones]);

    const ready = base !== null && !(selectedId && tilesLoading);

    return useMemo(() => {
        if (!selectedId || !zoned || !tileData)
            return { map: zoned, tiles: null, ready };

        const chunks = decodeTileLayers(tileData.chunks);

        if (!hasTileChunks(chunks)) return { map: zoned, tiles: null, ready };

        const { blocked } = deriveTileCells(
            {
                chunks,
                cols: zoned.cols,
                rows: zoned.rows,
                version: tileData.version,
            },
            TILE_BY_ID,
            { skipUnknown: true }
        );

        return {
            map: blocked.size
                ? {
                      ...zoned,
                      blocked: [
                          ...new Set([...(zoned.blocked ?? []), ...blocked]),
                      ],
                  }
                : zoned,
            tiles: { mapId: selectedId, version: tileData.version, chunks },
            ready,
        };
    }, [selectedId, zoned, tileData, ready]);
}
