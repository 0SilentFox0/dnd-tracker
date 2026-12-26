'use client';

import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { searchMentions } from '@/lib/api/scenario';
import { scenarioKeys } from '@/lib/hooks/scenario/keys';
import type { MentionOption } from '@/types/campaign/scenario';

export function useMentionSearch(
    campaignId: string
): (query: string) => Promise<MentionOption[]> {
    const queryClient = useQueryClient();

    return useCallback(
        (query: string) =>
            queryClient
                .fetchQuery({
                    queryKey: scenarioKeys.mentions(campaignId, query.trim()),
                    queryFn: () => searchMentions(campaignId, query.trim()),
                    staleTime: 60_000,
                })
                .catch(() => []),
        [campaignId, queryClient]
    );
}
