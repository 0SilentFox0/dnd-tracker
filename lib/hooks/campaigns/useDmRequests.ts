'use client';

import { useTranslations } from 'next-intl';
import { useQuery } from '@tanstack/react-query';

import { campaignKeys } from './keys';

import { answerDmRequest, getDmRequests } from '@/lib/api/campaigns';
import { useCrudMutation } from '@/lib/hooks/common';

export function useDmRequests(campaignId: string) {
    return useQuery({
        queryKey: campaignKeys.dmRequests(campaignId),
        queryFn: () => getDmRequests(campaignId),
        staleTime: Infinity,
    });
}

export function useAnswerDmRequest(campaignId: string) {
    const t = useTranslations('characters.dmRequests');

    return useCrudMutation({
        mutationFn: ({ id, answer }: { id: string; answer: string }) =>
            answerDmRequest(campaignId, id, answer),
        invalidateKeys: [campaignKeys.dmRequests(campaignId)],
        errorText: t('error'),
    });
}
