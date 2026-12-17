'use client';

import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { battleMapKeys } from './keys';

export function useRefreshBattleMap(campaignId: string, mapId: string) {
    const queryClient = useQueryClient();

    return useCallback(async () => {
        await queryClient.refetchQueries({
            queryKey: battleMapKeys.detail(campaignId, mapId),
        });
        void queryClient.invalidateQueries({
            queryKey: battleMapKeys.list(campaignId),
        });
    }, [queryClient, campaignId, mapId]);
}
