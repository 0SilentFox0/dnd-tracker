'use client';

import { useCallback, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { trackKeys, trackPlaylistKeys } from './keys';
import { useRenameTrack } from './useRenameTrack';
import { useTracks } from './useTracks';

import {
    createTrack,
    deleteTrack,
    reorderTracks,
    updateTrack,
    uploadTrackFile,
} from '@/lib/api/tracks';
import { TRACK_TITLE_MAX } from '@/lib/constants/media/music';
import { useConfirm, useCrudMutation, useNotify } from '@/lib/hooks/common';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { translateIssue } from '@/lib/i18n/translate/translate-issue';
import { moveTrackInGroup } from '@/lib/utils/audio/order';
import { readAudioDuration } from '@/lib/utils/audio/read-duration';
import { errorMessage } from '@/lib/utils/common/error-message';
import type { CampaignTrack, UpdateTrackData } from '@/types/media/audio';

export interface MusicLibrary {
    tracks: CampaignTrack[];
    isLoading: boolean;
    isBusy: boolean;
    upload(file: File): Promise<void>;
    addYoutube(data: { url: string; title?: string }): Promise<boolean>;
    rename(id: string, title: string): void;
    update(id: string, patch: UpdateTrackData): Promise<boolean>;
    remove(track: CampaignTrack): Promise<void>;
    move(id: string, dir: -1 | 1): void;
    saveDuration(id: string, sec: number): void;
}

const stripExtension = (name: string, fallback: string) =>
    name.replace(/\.[^.]+$/, '').slice(0, TRACK_TITLE_MAX) || fallback;

// battle state keeps only a track snapshot: YouTube keeps playing, a storage file disappears at once
const DELETE_NOTE_KEYS = {
    file: 'music.library.deleteNote.file',
    youtube: 'music.library.deleteNote.youtube',
} as const;

// one patch per track per session, even across remounts
const savedDurations = new Set<string>();

const NO_TRACKS: CampaignTrack[] = [];

export function useMusicLibrary(
    campaignId: string,
    initial?: CampaignTrack[],
    enabled = true
): MusicLibrary {
    const queryClient = useQueryClient();

    const confirm = useConfirm();

    const notify = useNotify();

    const t = useTranslator();

    const { data: tracks = initial ?? NO_TRACKS, isLoading } = useTracks(
        campaignId,
        {
            ...(initial && { initial }),
            enabled,
        }
    );

    const onError = useCallback(
        (e: unknown) =>
            void notify(
                translateIssue(t, {
                    message: errorMessage(e, 'music.library.saveFailed'),
                })
            ),
        [notify, t]
    );

    const invalidateKeys = [trackKeys.list(campaignId)];

    const { mutateAsync: uploadAsync, isPending: isUploading } =
        useCrudMutation({
            mutationFn: async (file: File) =>
                uploadTrackFile(campaignId, file, {
                    title: stripExtension(
                        file.name,
                        t('music.library.defaultTitle')
                    ),
                    durationSec: await readAudioDuration(file),
                }),
            invalidateKeys,
            onError,
        });

    const { mutateOk: addYoutube, isPending: isAddingYoutube } =
        useCrudMutation({
            mutationFn: (data: { url: string; title?: string }) =>
                createTrack(campaignId, { kind: 'youtube', ...data }),
            invalidateKeys,
            onError,
        });

    const { mutateOk: update, isPending: isUpdating } = useCrudMutation({
        mutationFn: ({ id, patch }: { id: string; patch: UpdateTrackData }) =>
            updateTrack(campaignId, id, patch),
        invalidateKeys,
        onError,
    });

    const { mutate: deleteMutate } = useCrudMutation({
        mutationFn: (id: string) => deleteTrack(campaignId, id),
        // playlist items cascade with the track
        invalidateKeys: [...invalidateKeys, trackPlaylistKeys.list(campaignId)],
        onError,
    });

    const { mutate: reorderMutate, isPending: isReordering } = useCrudMutation({
        mutationFn: (ids: string[]) => reorderTracks(campaignId, ids),
        onSuccess: (list) =>
            queryClient.setQueryData(trackKeys.list(campaignId), list),
        onError,
    });

    // onError already showed the error; the page only has to wait
    const upload = useCallback(
        async (file: File) => {
            await uploadAsync(file).catch(() => undefined);
        },
        [uploadAsync]
    );

    const rename = useRenameTrack(campaignId, onError);

    const remove = useCallback(
        async (track: CampaignTrack) => {
            if (
                await confirm({
                    title: t('music.library.deleteTitle', {
                        title: track.title,
                    }),
                    description: t(DELETE_NOTE_KEYS[track.kind]),
                    confirmLabel: t('common.actions.delete'),
                    destructive: true,
                })
            ) {
                deleteMutate(track.id);
            }
        },
        [confirm, deleteMutate, t]
    );

    const move = useCallback(
        (id: string, dir: -1 | 1) => {
            const next = moveTrackInGroup(tracks, id, dir);

            if (next) reorderMutate(next);
        },
        [tracks, reorderMutate]
    );

    const updateTrackFields = useCallback(
        (id: string, patch: UpdateTrackData) => update({ id, patch }),
        [update]
    );

    const saveDuration = useCallback(
        (id: string, sec: number) => {
            if (savedDurations.has(id)) return;

            savedDurations.add(id);
            updateTrack(campaignId, id, { durationSec: sec })
                .then((saved) =>
                    queryClient.setQueryData<CampaignTrack[]>(
                        trackKeys.list(campaignId),
                        (list) => list?.map((x) => (x.id === id ? saved : x))
                    )
                )
                .catch(() => savedDurations.delete(id));
        },
        [campaignId, queryClient]
    );

    const isBusy = isUploading || isAddingYoutube || isReordering || isUpdating;

    return useMemo(
        () => ({
            tracks,
            isLoading,
            isBusy,
            upload,
            addYoutube,
            rename,
            update: updateTrackFields,
            remove,
            move,
            saveDuration,
        }),
        [
            tracks,
            isLoading,
            isBusy,
            upload,
            addYoutube,
            rename,
            updateTrackFields,
            remove,
            move,
            saveDuration,
        ]
    );
}
