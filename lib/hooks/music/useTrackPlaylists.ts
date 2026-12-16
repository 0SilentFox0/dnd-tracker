'use client';

import { useQuery } from '@tanstack/react-query';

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
    setItems: (id: string, trackIds: string[]) => Promise<boolean>;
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

    const setItems = useCrudMutation({
        mutationFn: ({ id, trackIds }: { id: string; trackIds: string[] }) =>
            setTrackPlaylistItems(campaignId, id, trackIds),
        invalidateKeys,
        onError,
    });

    return {
        playlists: data ?? [],
        isLoading,
        actions: {
            create: create.mutateOk,
            rename: (id, name) => rename.mutateOk({ id, name }),
            remove: remove.mutateOk,
            setItems: (id, trackIds) => setItems.mutateOk({ id, trackIds }),
        },
    };
}
