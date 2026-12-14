import { useCallback, useMemo, useState } from 'react';

import { BattleStatus } from '@/lib/constants/battle';
import { useBattleMapEdges, useBattleMapTiles } from '@/lib/hooks/battle-maps';
import {
    composeEffectiveMap,
    type LibraryEdges,
} from '@/lib/utils/battle/map-storage/effective-map';
import {
    decodeTileLayers,
    hasTileChunks,
    TILE_PROPERTIES,
} from '@/lib/utils/battle/tiles/decode-layers';
import { deriveTileCells } from '@/lib/utils/battle/tiles/derive';
import type { BattleScene } from '@/types/api';

export function useBattleSceneMap(
    campaignId: string,
    rawBattle: BattleScene | undefined
) {
    // the server hides a prepared battle's map from players (403)
    const mapRef =
        rawBattle?.status === BattleStatus.PREPARED && !rawBattle.isDM
            ? undefined
            : rawBattle?.mapRef;

    const mapEdges = useBattleMapEdges(campaignId, mapRef);

    const mapTiles = useBattleMapTiles(
        campaignId,
        mapRef?.mapId,
        mapRef?.version,
        !!mapRef
    );

    const [heldEdges, setHeldEdges] = useState<LibraryEdges | undefined>();

    if (mapEdges.data && mapEdges.data !== heldEdges)
        setHeldEdges(mapEdges.data);

    const edges =
        mapEdges.data ?? (mapRef && mapEdges.isPending ? heldEdges : undefined);

    const tileChunks = useMemo(
        () => decodeTileLayers(mapTiles.data?.chunks),
        [mapTiles.data]
    );

    const decodedTileFields = useMemo(() => {
        if (!rawBattle?.map || !mapTiles.data || !hasTileChunks(tileChunks))
            return null;

        return deriveTileCells(
            {
                chunks: tileChunks,
                cols: rawBattle.map.cols,
                rows: rawBattle.map.rows,
                version: mapTiles.data.version,
            },
            TILE_PROPERTIES
        );
    }, [mapTiles.data, rawBattle, tileChunks]);

    const isMapPending =
        !!mapRef && (!edges || (mapTiles.isPending && !mapTiles.isError));

    const mapError = isMapPending ? mapEdges.error : null;

    const { refetch: refetchEdges } = mapEdges;

    const retry = useCallback(() => void refetchEdges(), [refetchEdges]);

    const battle = useMemo(() => {
        if (!rawBattle?.map || isMapPending) return rawBattle;

        const effective = composeEffectiveMap(
            rawBattle.map,
            rawBattle.mapState,
            edges
        );

        const blocked = decodedTileFields?.blocked;

        const map = blocked?.size
            ? {
                  ...effective,
                  blocked: [
                      ...new Set([...(effective.blocked ?? []), ...blocked]),
                  ],
              }
            : effective;

        return map === rawBattle.map ? rawBattle : { ...rawBattle, map };
    }, [rawBattle, edges, isMapPending, decodedTileFields]);

    return {
        battle,
        isMapPending,
        loading: isMapPending && !mapEdges.isError,
        error: mapError,
        retry,
        tiles:
            mapTiles.data && hasTileChunks(tileChunks)
                ? { chunks: tileChunks, version: mapTiles.data.version }
                : null,
    };
}
