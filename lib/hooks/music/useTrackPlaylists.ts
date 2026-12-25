'use client';

import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { trackPlaylistKeys } from './keys';

import {
    createTrackPlaylist,
    deleteTrackPlaylist,
    getTrackPlaylists,
    renameTrackPlaylist,
    setTrackPlaylistItems,
} from '@/lib/api/track-playlists';
import { useCrudMutation } from '@/lib/hooks/common';
import type { TrackPlaylist } from '@/types/audio';

export interface TrackPlaylistActions {
    create: (name: string) => Promise<boolean>;
    rename: (id: string, name: string) => Promise<boolean>;
    remove: (id: string) => Promise<boolean>;
    setItems: (
        id: string,
        next: string[] | ((current: string[]) => string[])
    ) => Promise<boolean>;
}

export function useTrackPlaylists(
    campaignId: string,
    options: { enabled?: boolean; onError?: (e: unknown) => void } = {}
): {
    playlists: TrackPlaylist[];
    isLoading: boolean;
    actions: TrackPlaylistActions;
} {
    const { enabled = true, onError } = options;

    const queryClient = useQueryClient();

    const listKey = trackPlaylistKeys.list(campaignId);

    const { data, isLoading } = useQuery<TrackPlaylist[]>({
        queryKey: trackPlaylistKeys.list(campaignId),
        queryFn: () => getTrackPlaylists(campaignId),
        enabled,
        staleTime: 60_000,
    });

    const invalidateKeys = [trackPlaylistKeys.list(campaignId)];

    const create = useCrudMutation({
        mutationFn: (name: string) => createTrackPlaylist(campaignId, name),
        invalidateKeys,
        onError,
    });

    const rename = useCrudMutation({
        mutationFn: ({ id, name }: { id: string; name: string }) =>
            renameTrackPlaylist(campaignId, id, name),
        invalidateKeys,
        onError,
    });

    const remove = useCrudMutation({
        mutationFn: (id: string) => deleteTrackPlaylist(campaignId, id),
        invalidateKeys,
        onError,
    });

    const applyItems = useCallback(
        (id: string, trackIds: string[]) =>
            queryClient.setQueryData<TrackPlaylist[]>(listKey, (list) =>
                list?.map((p) => (p.id === id ? { ...p, trackIds } : p))
            ),
        [queryClient, listKey]
    );

    const { mutateOk: mutateItems } = useCrudMutation({
        mutationFn: ({
            id,
            trackIds,
        }: {
            id: string;
            trackIds: string[];
            previous: string[];
        }) => setTrackPlaylistItems(campaignId, id, trackIds),
        // each save replaces the whole list: in order, or an older one lands last
        scope: { id: `track-playlist-items:${campaignId}` },
        onError: (error, vars) => {
            applyItems(vars.id, vars.previous);
            onError?.(error);
        },
    });

    const setItems = useCallback(
        (
            id: string,
            next: string[] | ((current: string[]) => string[])
        ) => {
            const previous =
                queryClient
                    .getQueryData<TrackPlaylist[]>(listKey)
                    ?.find((p) => p.id === id)?.trackIds ?? [];

            const trackIds = typeof next === 'function' ? next(previous) : next;

            void queryClient.cancelQueries({ queryKey: listKey });
            applyItems(id, trackIds);

            return mutateItems({ id, trackIds, previous });
        },
        [queryClient, listKey, applyItems, mutateItems]
    );

    return {
        playlists: data ?? [],
        isLoading,
        actions: {
            create: create.mutateOk,
            rename: (id, name) => rename.mutateOk({ id, name }),
            remove: remove.mutateOk,
            setItems,
        },
    };
}
