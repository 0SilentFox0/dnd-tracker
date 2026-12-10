'use client';

import { useQuery } from '@tanstack/react-query';

import { accountKeys } from './keys';

import { diceStyleApi } from '@/lib/api/dice-style';

const STALE_MS = 10 * 60 * 1000;

export function useCampaignDiceStyles(campaignId: string | null) {
    const { data } = useQuery({
        queryKey: accountKeys.campaignDiceStyles(campaignId ?? ''),
        queryFn: () => diceStyleApi.campaign(campaignId as string),
        enabled: campaignId !== null,
        staleTime: STALE_MS,
        retry: false,
    });

    return { data: data ?? null };
}
