'use client';

import { useTranslations } from 'next-intl';
import { useQueryClient } from '@tanstack/react-query';

import { sessionKeys } from './keys';

import { ApiError } from '@/lib/api/client';
import { retellSession } from '@/lib/api/sessions';
import { useCrudMutation, useOptionalNotify } from '@/lib/hooks/common';

export function useRetellSession(campaignId: string, sessionId: string) {
    const t = useTranslations('session.errors');

    const queryClient = useQueryClient();

    const notify = useOptionalNotify();

    return useCrudMutation({
        mutationFn: () => retellSession(campaignId, sessionId),
        onSuccess: (detail) =>
            queryClient.setQueryData(
                sessionKeys.detail(campaignId, sessionId),
                detail
            ),
        onError: (error) =>
            notify(
                error instanceof ApiError && error.errorKey
                    ? error.message
                    : t('retell')
            ),
    });
}
