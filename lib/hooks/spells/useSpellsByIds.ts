'use client';

import { useEffect } from 'react';
import {
    keepPreviousData,
    queryOptions,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';

import { spellKeys } from './keys';

import { getSpellsByIds } from '@/lib/api/spells';
import { REFERENCE_STALE_MS } from '@/lib/providers/query-provider';
import { whenIdle } from '@/lib/utils/common/async/idle';

const IDLE_FALLBACK_MS = 1500;

const idsKey = (ids: string[]) => [...new Set(ids)].sort().join(',');

const spellsByIdsQuery = (campaignId: string, key: string) =>
    queryOptions({
        queryKey: spellKeys.byIds(campaignId, key),
        queryFn: () => getSpellsByIds(campaignId, key.split(',')),
        staleTime: REFERENCE_STALE_MS,
    });

export function useSpellsByIds(
    campaignId: string,
    ids: string[],
    opts?: { enabled?: boolean; keepPrevious?: boolean }
) {
    const key = idsKey(ids);

    return useQuery({
        ...spellsByIdsQuery(campaignId, key),
        enabled: !!campaignId && !!key && (opts?.enabled ?? true),
        ...(opts?.keepPrevious && { placeholderData: keepPreviousData }),
    });
}

export function usePrefetchSpellsByIds(campaignId: string, ids: string[]) {
    const queryClient = useQueryClient();

    const key = idsKey(ids);

    useEffect(() => {
        if (!campaignId || !key) return;

        return whenIdle(
            () =>
                void queryClient.prefetchQuery(
                    spellsByIdsQuery(campaignId, key)
                ),
            IDLE_FALLBACK_MS
        );
    }, [queryClient, campaignId, key]);
}
