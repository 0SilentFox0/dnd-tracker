'use client';

import { useQuery } from '@tanstack/react-query';

import { unitKeys } from './keys';

import { getUnitProfile } from '@/lib/api/unit-profile';
import { LOCATION_PAGE_STALE_MS } from '@/lib/constants/campaign/world';

export function useUnitProfile(campaignId: string, unitId: string) {
    return useQuery({
        queryKey: unitKeys.profile(campaignId, unitId),
        queryFn: () => getUnitProfile(campaignId, unitId),
        staleTime: LOCATION_PAGE_STALE_MS,
    });
}
