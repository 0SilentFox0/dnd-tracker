import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { BattleStatus } from '@/lib/constants/battle';
import { TILE_BY_ID } from '@/lib/constants/tilesets/catalog';
import { useBattleMapEdges, useBattleMapTiles } from '@/lib/hooks/battle-maps';
import {
    composeEffectiveMap,
    type LibraryEdges,
} from '@/lib/utils/battle/map-storage/effective-map';
import {
    decodeTileLayers,
    hasTileChunks,
} from '@/lib/utils/battle/tiles/decode-layers';
import { deriveTileCells } from '@/lib/utils/battle/tiles/derive';
import type { BattleScene } from '@/types/api';

/** Tiles the DM hides are not sent to a player: each stroke of the fog brush asks for them again. */
function useRevealedTiles(
    rawBattle: BattleScene | undefined,
    { data, isFetching, refetch }: ReturnType<typeof useBattleMapTiles>
) {
    const ready = !!rawBattle;

    const askAgain = !rawBattle?.isDM && (!!data?.fogged || isFetching);

    const onReveal = useCallback(() => {
        if (askAgain) void refetch();
    }, [askAgain, refetch]);

    const fog = rawBattle?.mapState?.fog;

    const revealed = fog?.mode === 'reveal' ? fog.revealed : undefined;

    const seen = useRef<{ revealed: typeof revealed } | null>(null);

    useEffect(() => {
        if (!ready) return;

        const before = seen.current;

        seen.current = { revealed };

        if (before && before.revealed !== revealed) onReveal();
    }, [ready, revealed, onReveal]);
}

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

    const baseMap = rawBattle?.map;

    const cols = baseMap?.cols;

    const rows = baseMap?.rows;

    const tileVersion = mapTiles.data?.version;

    const fogged = mapTiles.data?.fogged;

    useRevealedTiles(rawBattle, mapTiles);

    const drawnBlocked = useMemo(
        () =>
            cols !== undefined &&
            rows !== undefined &&
            tileVersion !== undefined &&
            hasTileChunks(tileChunks)
                ? deriveTileCells(
                      { chunks: tileChunks, cols, rows, version: tileVersion },
                      TILE_BY_ID,
                      { skipUnknown: true }
                  ).blocked
                : undefined,
        [cols, rows, tileVersion, tileChunks]
    );

    const tileBlocked = useMemo(
        () => (fogged ? new Set(fogged.blocked) : drawnBlocked),
        [fogged, drawnBlocked]
    );

    const isMapPending =
        !!mapRef && (!edges || (mapTiles.isPending && !mapTiles.isError));

    const mapError = isMapPending ? mapEdges.error : null;

    const { refetch: refetchEdges } = mapEdges;

    const retry = useCallback(() => void refetchEdges(), [refetchEdges]);

    const mapState = rawBattle?.mapState;

    const map = useMemo(() => {
        if (!baseMap) return baseMap;

        const effective = composeEffectiveMap(baseMap, mapState, edges);

        return tileBlocked?.size
            ? {
                  ...effective,
                  blocked: [
                      ...new Set([
                          ...(effective.blocked ?? []),
                          ...tileBlocked,
                      ]),
                  ],
              }
            : effective;
    }, [baseMap, mapState, edges, tileBlocked]);

    const battle = useMemo(
        () =>
            !rawBattle || isMapPending || map === rawBattle.map
                ? rawBattle
                : { ...rawBattle, map },
        [rawBattle, isMapPending, map]
    );

    return {
        battle,
        isMapPending,
        loading: isMapPending && !mapEdges.isError,
        error: mapError,
        retry,
        tiles:
            tileVersion !== undefined && hasTileChunks(tileChunks)
                ? { chunks: tileChunks, version: tileVersion }
                : null,
    };
}
