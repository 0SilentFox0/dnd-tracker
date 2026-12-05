'use client';

import { useQuery } from '@tanstack/react-query';

import { locationPageKeys } from '../keys';

import { getLocationPage } from '@/lib/api/world';
import { LOCATION_PAGE_STALE_MS } from '@/lib/constants/world';

export function useLocationPage(
    campaignId: string,
    markerId: string,
    enabled = true
) {
    return useQuery({
        queryKey: locationPageKeys.detail(campaignId, markerId),
        queryFn: () => getLocationPage(campaignId, markerId),
        staleTime: LOCATION_PAGE_STALE_MS,
        enabled,
    });
}
