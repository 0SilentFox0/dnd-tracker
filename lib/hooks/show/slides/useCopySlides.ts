'use client';

import { useTranslations } from 'next-intl';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { copySlides } from '@/lib/api/decks';
import { useNotify } from '@/lib/hooks/common';
import { showKeys } from '@/lib/hooks/show/keys';
import { errorMessage } from '@/lib/utils/common/error-message';
import type { CopySlidesData } from '@/types/media/show';

export function useCopySlides(campaignId: string) {
    const t = useTranslations('show');

    const queryClient = useQueryClient();

    const notify = useNotify();

    const { mutateAsync, isPending } = useMutation({
        mutationFn: ({
            targetDeckId,
            data,
        }: {
            targetDeckId: string;
            data: CopySlidesData;
        }) => copySlides(campaignId, targetDeckId, data),
        onSuccess: (_deck, { targetDeckId }) => {
            void queryClient.invalidateQueries({
                queryKey: showKeys.decks(campaignId),
            });
            void queryClient.invalidateQueries({
                queryKey: showKeys.deck(campaignId, targetDeckId),
            });
        },
        onError: (error) =>
            void notify(errorMessage(error, t('errors.action'))),
    });

    return {
        copy: (targetDeckId: string, data: CopySlidesData) =>
            mutateAsync({ targetDeckId, data }).then(
                () => true,
                () => false
            ),
        pending: isPending,
    };
}
