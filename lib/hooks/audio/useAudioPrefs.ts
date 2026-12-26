'use client';
import { useMemo } from 'react';

import {
    AUDIO_MUTED_KEY,
    AUDIO_PLAYLIST_KEY,
    AUDIO_VIDEO_KEY,
    AUDIO_VOLUME_KEY,
    DEFAULT_AUDIO_VOLUME,
} from '@/lib/constants/media/music';
import {
    createStorageFlag,
    createStorageNumber,
    useStorageValue,
} from '@/lib/hooks/common';
import { clamp } from '@/lib/utils/common/clamp';

export interface AudioPrefs {
    volume: number;
    muted: boolean;
    setVolume(v: number): void;
    toggleMute(): void;
    video: { shown: boolean; set(v: boolean): void };
    playlist: { open: boolean; set(v: boolean): void };
}

const volumeStore = createStorageNumber(
    AUDIO_VOLUME_KEY,
    DEFAULT_AUDIO_VOLUME,
    (v) => clamp(v, 0, 1)
);

const mutedFlag = createStorageFlag(AUDIO_MUTED_KEY, false);

const videoFlag = createStorageFlag(AUDIO_VIDEO_KEY, true);

const playlistFlag = createStorageFlag(AUDIO_PLAYLIST_KEY, true);

export const readAudioPrefs = (): { volume: number; muted: boolean } => ({
    volume: volumeStore.get(),
    muted: mutedFlag.get(),
});

export function useAudioPrefs(): AudioPrefs {
    const volume = useStorageValue(volumeStore, DEFAULT_AUDIO_VOLUME);

    const muted = useStorageValue(mutedFlag, false);

    const video = useStorageValue(videoFlag, true);

    const playlist = useStorageValue(playlistFlag, true);

    return useMemo(
        () => ({
            volume,
            muted,
            setVolume: volumeStore.set,
            toggleMute: () => mutedFlag.set(!mutedFlag.get()),
            video: { shown: video, set: videoFlag.set },
            playlist: { open: playlist, set: playlistFlag.set },
        }),
        [volume, muted, video, playlist]
    );
}
