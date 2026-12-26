'use client';

import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { trackKeys } from './keys';

import { updateTrack } from '@/lib/api/tracks';
import { useCrudMutation } from '@/lib/hooks/common';
import type { CampaignTrack } from '@/types/media/audio';

export function useToggleFavorite(
    campaignId: string,
    onError?: (e: unknown) => void
): (id: string, isFavorite: boolean) => void {
    const queryClient = useQueryClient();

    const key = trackKeys.list(campaignId);

    const patch = useCallback(
        (id: string, isFavorite: boolean) =>
            queryClient.setQueryData<CampaignTrack[]>(key, (tracks) =>
                tracks?.map((t) => (t.id === id ? { ...t, isFavorite } : t))
            ),
        [queryClient, key]
    );

    const { mutate } = useCrudMutation({
        mutationFn: ({ id, isFavorite }: { id: string; isFavorite: boolean }) =>
            updateTrack(campaignId, id, { isFavorite }),
        onMutate: async ({ id, isFavorite }) => {
            await queryClient.cancelQueries({ queryKey: key });
            patch(id, isFavorite);

            return { id, was: !isFavorite };
        },
        onError: (error, _vars, context) => {
            if (context) patch(context.id, context.was);

            onError?.(error);
        },
        onSuccess: (row) => {
            queryClient.setQueryData<CampaignTrack[]>(key, (tracks) =>
                tracks?.map((t) => (t.id === row.id ? { ...t, ...row } : t))
            );
        },
    });

    return useCallback(
        (id: string, isFavorite: boolean) => mutate({ id, isFavorite }),
        [mutate]
    );
}
