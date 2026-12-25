'use client';

import {
    skipToken,
    useMutation,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';

import { battleMapKeys } from './keys';
import { announceMapLibraryChange } from './mapLibrarySync';

import {
    cloneBattleMap,
    createBattleMap,
    deleteBattleMap,
    getBattleMap,
    getBattleMaps,
    getBattleMapTiles,
} from '@/lib/api/battle-maps';
import type { BattleMapInput } from '@/lib/schemas/battle-maps';

export function useBattleMaps(
    campaignId: string,
    enabled = true,
    options: {
        staleTime?: number;
        refetchOnWindowFocus?: boolean | 'always';
    } = {}
) {
    return useQuery({
        queryKey: battleMapKeys.list(campaignId),
        queryFn: () => getBattleMaps(campaignId),
        enabled,
        staleTime: 60_000,
        ...options,
    });
}

export function useBattleMap(
    campaignId: string,
    mapId: string,
    enabled = true
) {
    return useQuery({
        queryKey: battleMapKeys.detail(campaignId, mapId),
        queryFn: enabled ? () => getBattleMap(campaignId, mapId) : skipToken,
        staleTime: 0,
    });
}

export function useBattleMapTiles(
    campaignId: string,
    mapId: string | undefined,
    version?: number,
    enabled = mapId !== undefined
) {
    return useQuery({
        queryKey: battleMapKeys.tiles(campaignId, mapId ?? '', version),
        queryFn: mapId
            ? () => getBattleMapTiles(campaignId, mapId, version)
            : skipToken,
        enabled,
        staleTime: 0,
    });
}

export function useBattleMapMutations(campaignId: string) {
    const queryClient = useQueryClient();

    const onSuccess = () => {
        announceMapLibraryChange(campaignId);

        return queryClient.invalidateQueries({
            queryKey: battleMapKeys.list(campaignId),
        });
    };

    return {
        create: useMutation({
            mutationFn: (data: BattleMapInput) =>
                createBattleMap(campaignId, data),
            onSuccess,
        }),
        remove: useMutation({
            mutationFn: (mapId: string) => deleteBattleMap(campaignId, mapId),
            onSuccess: (_data, mapId) => {
                queryClient.removeQueries({
                    queryKey: battleMapKeys.detail(campaignId, mapId),
                });

                return onSuccess();
            },
        }),
        clone: useMutation({
            mutationFn: (v: { mapId: string; name?: string }) =>
                cloneBattleMap(campaignId, v.mapId, v.name),
            onSuccess,
        }),
    };
}
