'use client';

import { useTranslations } from 'next-intl';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { campaignKeys } from './keys';

import { advanceGameClock, getGameClock } from '@/lib/api/campaigns';
import { useCrudMutation } from '@/lib/hooks/common';

const STALE_MS = 60_000;

export function useGameClock(campaignId: string) {
    const live = !!process.env.NEXT_PUBLIC_PUSHER_KEY;

    return useQuery({
        queryKey: campaignKeys.clock(campaignId),
        queryFn: () => getGameClock(campaignId),
        staleTime: live ? Infinity : STALE_MS,
        refetchInterval: live ? false : STALE_MS,
    });
}

export function useAdvanceClock(campaignId: string) {
    const t = useTranslations('rest.clock.errors');

    const queryClient = useQueryClient();

    return useCrudMutation({
        mutationFn: (minutes: number) => advanceGameClock(campaignId, minutes),
        errorText: t('advance'),
        onSuccess: ({ gameMinutes }) =>
            queryClient.setQueryData(campaignKeys.clock(campaignId), {
                gameMinutes,
            }),
    });
}
