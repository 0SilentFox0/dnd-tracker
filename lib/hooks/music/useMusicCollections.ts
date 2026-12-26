'use client';

import { useCallback, useMemo } from 'react';

import { useToggleFavorite } from './useToggleFavorite';
import { useTrackPlaylists } from './useTrackPlaylists';

import { useConfirm, useNotify } from '@/lib/hooks/common';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { translateIssue } from '@/lib/i18n/translate/translate-issue';
import { moveTrack } from '@/lib/utils/audio/order';
import { errorMessage } from '@/lib/utils/common/error-message';
import type { TrackPlaylist } from '@/types/media/audio';

export interface MusicCollectionActions {
    create(name: string): Promise<boolean>;
    rename(id: string, name: string): Promise<boolean>;
    remove(playlist: TrackPlaylist): Promise<void>;
    addTrack(playlistId: string, trackId: string): void;
    removeTrack(playlistId: string, trackId: string): void;
    moveTrack(playlistId: string, trackId: string, dir: -1 | 1): void;
}

export interface MusicCollections {
    playlists: TrackPlaylist[];
    toggleFavorite(id: string, isFavorite: boolean): void;
    actions: MusicCollectionActions;
}

export function useMusicCollections(
    campaignId: string,
    enabled = true
): MusicCollections {
    const notify = useNotify();

    const confirm = useConfirm();

    const t = useTranslator();

    const onError = useCallback(
        (e: unknown) =>
            void notify(
                translateIssue(t, {
                    message: errorMessage(e, 'music.library.saveFailed'),
                })
            ),
        [notify, t]
    );

    const { playlists, actions } = useTrackPlaylists(campaignId, {
        enabled,
        onError,
    });

    const toggleFavorite = useToggleFavorite(campaignId, onError);

    return useMemo(
        () => ({
            playlists,
            toggleFavorite,
            actions: {
                create: actions.create,
                rename: actions.rename,
                remove: async (playlist) => {
                    if (
                        await confirm({
                            title: t('music.playlists.deleteTitle', {
                                name: playlist.name,
                            }),
                            description: t('music.playlists.deleteNote'),
                            confirmLabel: t('common.actions.delete'),
                            destructive: true,
                        })
                    )
                        await actions.remove(playlist.id);
                },
                addTrack: (playlistId, trackId) =>
                    void actions.setItems(playlistId, (ids) =>
                        ids.includes(trackId) ? ids : [...ids, trackId]
                    ),
                removeTrack: (playlistId, trackId) =>
                    void actions.setItems(playlistId, (ids) =>
                        ids.filter((id) => id !== trackId)
                    ),
                moveTrack: (playlistId, trackId, dir) =>
                    void actions.setItems(playlistId, (ids) =>
                        moveTrack(ids, ids.indexOf(trackId), dir)
                    ),
            },
        }),
        [playlists, toggleFavorite, actions, confirm, t]
    );
}
