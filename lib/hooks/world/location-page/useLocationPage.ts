'use client';

import { useQuery } from '@tanstack/react-query';

import { enemyPageKeys, locationPageKeys } from '../keys';

import { getEnemyPage, getLocationPage } from '@/lib/api/world';
import { LOCATION_PAGE_STALE_MS } from '@/lib/constants/world';

export function useLocationPage(
    campaignId: string,
    id: string,
    enemy = false
) {
    return useQuery({
        queryKey: enemy
            ? enemyPageKeys.detail(campaignId, id)
            : locationPageKeys.detail(campaignId, id),
        queryFn: () =>
            enemy ? getEnemyPage(campaignId, id) : getLocationPage(campaignId, id),
        staleTime: LOCATION_PAGE_STALE_MS,
    });
}
