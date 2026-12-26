'use client';

import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { battleMapKeys } from './keys';

import { announceMapLibraryChange } from '@/lib/hooks/battle-maps/library/sync';
import { terrainKeys } from '@/lib/hooks/terrain/keys';

/**
 * Reads the map again after a change made past its editor, which must be unmounted: it keeps what it started from.
 * `changed` tells the library, in other tabs too.
 */
export function useRefreshBattleMap(campaignId: string, mapId: string) {
    const queryClient = useQueryClient();

    return useCallback(
        async (changed: boolean) => {
            await Promise.all([
                queryClient.refetchQueries({
                    queryKey: battleMapKeys.detail(campaignId, mapId),
                }),
                // another tab may have painted the map meanwhile; an own save has put its record there already
                changed
                    ? undefined
                    : queryClient.refetchQueries({
                          queryKey: terrainKeys.scene({ kind: 'battle', campaignId, mapId }),
                      }),
            ]);

            if (!changed) return;

            void queryClient.invalidateQueries({
                queryKey: battleMapKeys.list(campaignId),
            });
            announceMapLibraryChange(campaignId);
        },
        [queryClient, campaignId, mapId]
    );
}
