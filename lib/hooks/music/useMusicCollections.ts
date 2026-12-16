'use client';

import { useCallback, useMemo } from 'react';

import { useToggleFavorite } from './useToggleFavorite';
import { useTrackPlaylists } from './useTrackPlaylists';

import { useConfirm, useNotify } from '@/lib/hooks/common';
import { translateIssue } from '@/lib/i18n/translate-issue';
import { useTranslator } from '@/lib/i18n/use-translator';
import { moveTrack } from '@/lib/utils/audio/order';
import { errorMessage } from '@/lib/utils/common/error-message';
import type { TrackPlaylist } from '@/types/audio';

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

    const itemsOf = useCallback(
        (id: string) => playlists.find((p) => p.id === id)?.trackIds ?? [],
        [playlists]
    );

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
                addTrack: (playlistId, trackId) => {
                    const ids = itemsOf(playlistId);

                    if (!ids.includes(trackId))
                        void actions.setItems(playlistId, [...ids, trackId]);
                },
                removeTrack: (playlistId, trackId) =>
                    void actions.setItems(
                        playlistId,
                        itemsOf(playlistId).filter((id) => id !== trackId)
                    ),
                moveTrack: (playlistId, trackId, dir) => {
                    const ids = itemsOf(playlistId);

                    void actions.setItems(
                        playlistId,
                        moveTrack(ids, ids.indexOf(trackId), dir)
                    );
                },
            },
        }),
        [playlists, toggleFavorite, actions, confirm, t, itemsOf]
    );
}
