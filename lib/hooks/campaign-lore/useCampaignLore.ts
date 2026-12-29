'use client';

import { useQuery } from '@tanstack/react-query';

import { campaignLoreKeys } from './keys';

import { getCampaignLore } from '@/lib/api/campaign-lore';
import { LOCATION_PAGE_STALE_MS } from '@/lib/constants/campaign/world';

export function useCampaignLore(campaignId: string) {
    return useQuery({
        queryKey: campaignLoreKeys.detail(campaignId),
        queryFn: () => getCampaignLore(campaignId),
        staleTime: LOCATION_PAGE_STALE_MS,
    });
}
