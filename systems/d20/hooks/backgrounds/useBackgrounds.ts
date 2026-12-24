import { useTranslations } from 'next-intl';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { backgroundKeys } from './keys';

import {
    createBackground,
    deleteBackground,
    getBackground,
    getBackgrounds,
    updateBackground,
} from '@/systems/d20/api/backgrounds';
import { characterKeys } from '@/lib/hooks/characters/keys';
import { useCrudMutation } from '@/lib/hooks/common';
import { REFERENCE_STALE_MS } from '@/lib/providers/query-provider';
import type { BackgroundData, BackgroundFormData } from '@/types/backgrounds';

const backgroundDependentKeys = (campaignId: string) => [
    backgroundKeys.list(campaignId),
    characterKeys.sheet(campaignId),
];

export function useBackgrounds(
    campaignId: string,
    opts?: { enabled?: boolean }
) {
    return useQuery<BackgroundData[]>({
        queryKey: backgroundKeys.list(campaignId),
        staleTime: REFERENCE_STALE_MS,
        queryFn: () => getBackgrounds(campaignId),
        enabled: opts?.enabled ?? true,
    });
}

export function useBackground(campaignId: string, backgroundId: string) {
    return useQuery<BackgroundData>({
        queryKey: backgroundKeys.detail(campaignId, backgroundId),
        staleTime: REFERENCE_STALE_MS,
        queryFn: () => getBackground(campaignId, backgroundId),
    });
}

export function useCreateBackground(campaignId: string) {
    const queryClient = useQueryClient();

    return useCrudMutation({
        mutationFn: (data: BackgroundFormData) =>
            createBackground(campaignId, data),
        // the caller selects the new id at once; an immediate refetch can still return a stale list without it
        onSuccess: (created) => {
            queryClient.setQueryData<BackgroundData[]>(
                backgroundKeys.list(campaignId),
                (list) =>
                    list && !list.some((b) => b.id === created.id)
                        ? [...list, created]
                        : list
            );

            void queryClient.invalidateQueries({
                queryKey: backgroundKeys.list(campaignId),
                refetchType: 'none',
            });
        },
    });
}

export function useUpdateBackground(campaignId: string) {
    const t = useTranslations('backgrounds');

    return useCrudMutation({
        mutationFn: ({
            backgroundId,
            data,
        }: {
            backgroundId: string;
            data: Partial<BackgroundFormData>;
        }) => updateBackground(campaignId, backgroundId, data),
        invalidateKeys: backgroundDependentKeys(campaignId),
        errorText: t('form.saveError'),
    });
}

export function useDeleteBackground(campaignId: string) {
    return useCrudMutation({
        mutationFn: (backgroundId: string) =>
            deleteBackground(campaignId, backgroundId),
        invalidateKeys: backgroundDependentKeys(campaignId),
    });
}
