'use client';

import { useQuery } from '@tanstack/react-query';

import { sessionKeys } from './keys';

import { getActiveSession } from '@/lib/api/sessions';

export function useActiveSession(
    campaignId: string,
    { enabled = true }: { enabled?: boolean } = {}
) {
    return useQuery({
        queryKey: sessionKeys.active(campaignId),
        queryFn: () => getActiveSession(campaignId),
        enabled,
        staleTime: Infinity,
        refetchOnReconnect: true,
    });
}
