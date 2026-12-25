'use client';

import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { battleMapKeys } from './keys';
import { announceMapLibraryChange } from './mapLibrarySync';

import { type ManualWrite, useManualSave } from '@/lib/hooks/common';

export interface MapIds {
    campaignId: string;
    mapId: string;
}

interface MapVersions {
    version: number;
    sceneVersion: number;
}

export type MapWrite<T> = ManualWrite<MapVersions, T>;

export type MapWrites = ReturnType<typeof useMapWrites>;

/**
 * The only holder of the versions of the open map: every save, detach and delete of its editor goes through `write`.
 */
export function useMapWrites({ campaignId, mapId }: MapIds, opened: MapVersions) {
    const queryClient = useQueryClient();

    const { save } = useManualSave(opened);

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

    return { write };
}
