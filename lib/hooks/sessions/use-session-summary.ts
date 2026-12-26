'use client';

import { useQuery } from '@tanstack/react-query';

import { sessionKeys } from './keys';

import { getSessionDetail } from '@/lib/api/sessions';
import type { SessionDetail } from '@/types/campaign/sessions';

export function useSessionSummary(
    campaignId: string,
    sessionId: string | null,
    initial?: SessionDetail
) {
    return useQuery({
        queryKey: sessionKeys.detail(campaignId, sessionId ?? ''),
        queryFn: () => getSessionDetail(campaignId, sessionId as string),
        enabled: sessionId !== null,
        initialData: initial,
        staleTime: Infinity,
    });
}
