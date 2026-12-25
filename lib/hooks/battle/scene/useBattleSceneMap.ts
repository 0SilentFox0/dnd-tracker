import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { BattleStatus } from '@/lib/constants/battle';
import { TILE_BY_ID } from '@/lib/constants/tilesets/catalog';
import { useBattleMapEdges, useBattleMapTiles } from '@/lib/hooks/battle-maps';
import { knownMap } from '@/lib/utils/battle/fog/known-map';
import {
    fogModeOf,
    fogSightOfPlayers,
} from '@/lib/utils/battle/fog/participant-visibility';
import { zonesOfPlayers } from '@/lib/utils/battle/fog/unseen-hazards';
import {
    composeEffectiveMap,
    type LibraryEdges,
} from '@/lib/utils/battle/map-storage/effective-map';
import {
    decodeTileLayers,
    hasTileChunks,
} from '@/lib/utils/battle/tiles/decode-layers';
import { deriveTileCells } from '@/lib/utils/battle/tiles/derive';
import { NO_ORDER } from '@/lib/utils/battle/view';
import type { BattleScene } from '@/types/api';
import type { BattleMapConfig } from '@/types/battle-grid';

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

/**
 * Under a fog the DM opens by hand a player plans the steps, the aim and the light over what is open:
 * counted on the true walls, their outlines would draw what the fog hides.
 */
function usePlayerMap(
    rawBattle: BattleScene | undefined,
    map: BattleMapConfig | null | undefined
) {
    const fog = rawBattle?.mapState?.fog;

    const hides = !rawBattle?.isDM && fogModeOf({ map, fog }) === 'reveal';

    // only an eye or a zone of somebody opens cells of its own, or every change of a fighter would make a new map
    const order =
        map?.sensors || map?.spellZones
            ? (rawBattle?.initiativeOrder ?? NO_ORDER)
            : NO_ORDER;

    return useMemo(() => {
        const cells =
            map && hides
                ? fogSightOfPlayers({ map, fog, dmUserIds: null }, order).visible
                : null;

        return map && cells
            ? knownMap(map, {
                  cells,
                  rim: true,
                  keepZones: zonesOfPlayers(map, order, null),
              })
            : map;
    }, [map, hides, fog, order]);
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

    useRevealedTiles(rawBattle, mapTiles);

    const tileBlocked = useMemo(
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

    const isMapPending =
        !!mapRef && (!edges || (mapTiles.isPending && !mapTiles.isError));

    const mapError = isMapPending ? mapEdges.error : null;

    const { refetch: refetchEdges } = mapEdges;

    const retry = useCallback(() => void refetchEdges(), [refetchEdges]);

    const mapState = rawBattle?.mapState;

    const wholeMap = useMemo(() => {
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

    const map = usePlayerMap(rawBattle, wholeMap);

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
