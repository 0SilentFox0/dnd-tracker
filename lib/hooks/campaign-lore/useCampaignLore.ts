'use client';

import { useQuery } from '@tanstack/react-query';

import { campaignLoreKeys } from './keys';

import { getCampaignLore } from '@/lib/api/campaign-lore';

/** Read anew by every editor before it seeds its draft: two DMs may write the same lore. */
export function useCampaignLore(
    campaignId: string,
    { enabled }: { enabled: boolean }
) {
    return useQuery({
        queryKey: campaignLoreKeys.detail(campaignId),
        queryFn: () => getCampaignLore(campaignId),
        enabled,
        staleTime: 0,
        refetchOnMount: 'always',
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
    });
}
