'use client';

import { useCallback, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { trackPlaylistKeys } from './keys';

import {
    createTrackPlaylist,
    deleteTrackPlaylist,
    getTrackPlaylists,
    renameTrackPlaylist,
    setTrackPlaylistItems,
} from '@/lib/api/track-playlists';
import { isLastInScope, useCrudMutation } from '@/lib/hooks/common';
import type { TrackPlaylist } from '@/types/media/audio';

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

    const itemsScope = `track-playlist-items:${campaignId}`;

    const failedSave = useRef(false);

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
        scope: { id: itemsScope },
        onError: (error, vars) => {
            failedSave.current = true;

            // a queued save carries its own list: it stays on screen
            if (isLastInScope(queryClient, itemsScope))
                applyItems(vars.id, vars.previous);

            onError?.(error);
        },
        onSettled: () => {
            if (!failedSave.current) return;

            if (!isLastInScope(queryClient, itemsScope)) return;

            failedSave.current = false;
            void queryClient.invalidateQueries({ queryKey: listKey });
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
