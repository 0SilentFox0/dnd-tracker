'use client';

import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { getBattleMap, getMapArt } from '@/lib/api/battle-maps';
import { battleMapKeys } from '@/lib/hooks/battle-maps/keys';
import { announceMapLibraryChange } from '@/lib/hooks/battle-maps/library/sync';
import { type ManualWrite, useManualSave } from '@/lib/hooks/common';

export interface MapIds {
    campaignId: string;
    mapId: string;
}

interface MapVersions {
    version: number;
    sceneVersion: number;
    /** A rename makes no version; it moves with `version`. */
    name: string;
}

export type MapVersionKey = 'version' | 'sceneVersion';

export type MapWrite<T> = ManualWrite<MapVersions, T>;

export type MapWrites = ReturnType<typeof useMapWrites>;

/**
 * The only holder of the versions of the open map: every save, detach and delete of its editor goes through `write`.
 */
export function useMapWrites(
    { campaignId, mapId }: MapIds,
    opened: MapVersions,
    onReload?: () => void
) {
    const queryClient = useQueryClient();

    const { save, rebase: moveBase } = useManualSave(opened);

    const announce = useCallback(() => {
        void queryClient.invalidateQueries({
            queryKey: battleMapKeys.detail(campaignId, mapId),
            refetchType: 'none',
        });
        void queryClient.invalidateQueries({
            queryKey: battleMapKeys.tiles(campaignId, mapId),
        });
        void queryClient.invalidateQueries({
            queryKey: battleMapKeys.list(campaignId),
        });
        announceMapLibraryChange(campaignId);
    }, [queryClient, campaignId, mapId]);

    const write = useCallback(
        <T>(write: MapWrite<T>) =>
            save<T>({
                ...write,
                accept: (result) => {
                    const versions = write.accept(result);

                    announce();

                    return versions;
                },
            }),
        [save, announce]
    );

    const rebase = useCallback(
        async (keys: MapVersionKey[]) => {
            const [map, art] = await Promise.all([
                keys.includes('version') ? getBattleMap(campaignId, mapId) : null,
                keys.includes('sceneVersion') ? getMapArt(campaignId, mapId) : null,
            ]);

            moveBase({
                ...(map && { version: map.version, name: map.name }),
                ...(art && { sceneVersion: art.sceneVersion }),
            });
        },
        [moveBase, campaignId, mapId]
    );

    return {
        write,
        /** Takes the stored versions as the base: the next write goes over what was changed elsewhere. */
        rebase,
        /** Drops the edits and opens the stored map again. */
        reload: () => onReload?.(),
    };
}
