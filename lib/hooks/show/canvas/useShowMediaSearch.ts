'use client';

import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { showKeys } from '../keys';

import { searchShowMedia } from '@/lib/api/show';
import { SEARCH_DEBOUNCE_MS, useDebouncedValue } from '@/lib/hooks/common';
import type {
    OverlayRefType,
    ShowMediaOption,
} from '@/types/media/show-layers';

const STALE_MS = 60_000;

export function useShowMediaSearch(
    campaignId: string,
    q: string,
    enabled: boolean
): {
    options: ShowMediaOption[];
    loading: boolean;
    loadError: Error | null;
    reload(): void;
    lookup(ref: {
        type: OverlayRefType;
        id: string;
    }): Promise<ShowMediaOption | null>;
} {
    const queryClient = useQueryClient();

    const debounced = useDebouncedValue(q.trim(), SEARCH_DEBOUNCE_MS);

    const { data, isFetching, error, refetch } = useQuery({
        queryKey: showKeys.media(campaignId, debounced),
        queryFn: () => searchShowMedia(campaignId, { q: debounced }),
        enabled,
        staleTime: STALE_MS,
    });

    const lookup = useCallback(
        async ({ type, id }: { type: OverlayRefType; id: string }) => {
            const ref = `${type}:${id}`;

            const found = await queryClient.fetchQuery({
                queryKey: showKeys.media(campaignId, `ref:${ref}`),
                queryFn: () => searchShowMedia(campaignId, { ref }),
                staleTime: 0,
            });

            return found[0] ?? null;
        },
        [campaignId, queryClient]
    );

    return {
        options: data ?? [],
        loading: enabled && isFetching,
        loadError: data ? null : error,
        reload: () => void refetch(),
        lookup,
    };
}
