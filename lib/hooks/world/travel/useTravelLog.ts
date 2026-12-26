'use client';

import { useQuery } from '@tanstack/react-query';

import { getTravelLog } from '@/lib/api/world';
import { worldKeys } from '@/lib/hooks/world/keys';
import type { WorldTravelEntry } from '@/types/campaign/world';

const STALE_MS = 15_000;

export function useTravelLog(campaignId: string) {
    return useQuery<WorldTravelEntry[]>({
        queryKey: worldKeys.log(campaignId),
        queryFn: () => getTravelLog(campaignId),
        staleTime: STALE_MS,
    });
}
