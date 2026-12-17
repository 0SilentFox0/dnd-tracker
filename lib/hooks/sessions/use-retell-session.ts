'use client';

import { useTranslations } from 'next-intl';
import { useQueryClient } from '@tanstack/react-query';

import { sessionKeys } from './keys';

import { retellSession } from '@/lib/api/sessions';
import { useCrudMutation } from '@/lib/hooks/common';

export function useRetellSession(campaignId: string, sessionId: string) {
    const t = useTranslations('session.errors');

    const queryClient = useQueryClient();

    return useCrudMutation({
        mutationFn: () => retellSession(campaignId, sessionId),
        onSuccess: (detail) =>
            queryClient.setQueryData(
                sessionKeys.detail(campaignId, sessionId),
                detail
            ),
        errorText: t('retell'),
    });
}
