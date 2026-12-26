'use client';

import {
    createContext,
    useCallback,
    useContext,
    useMemo,
    useState,
} from 'react';
import { type QueryClient, useQueryClient } from '@tanstack/react-query';

import type { AudioHost } from './host';
import { type AudioControl, useAudioControl } from './useAudioControl';
import { useAudioElementSync } from './useAudioElementSync';
import { type AudioPrefs, useAudioPrefs } from './useAudioPrefs';
import { useAudioState } from './useAudioState';

import { type MusicLibrary, useMusicLibrary } from '@/lib/hooks/music';
import type { BattleAudioState } from '@/types/media/audio';

export interface PlayerAudioDm {
    control: AudioControl;
    library: MusicLibrary;
    musicHref: string;
    readOnly: boolean;
}

export interface PlayerAudioValue {
    state: BattleAudioState | null;
    clockOffsetMs: number;
    sound: { unlocked: boolean; unlock(): void; failed: boolean };
    prefs: AudioPrefs;
    dm: PlayerAudioDm | null;
    // reported by the one mounted YouTube player, for docks that do not own it
    youtube: YoutubeStatus & { report(status: YoutubeStatus): void };
}

export type YoutubeStatus = { needsTap: boolean; failed: boolean };

export const AudioPlayerContext = createContext<PlayerAudioValue | null>(null);

// the browser keeps allowing sound across client navigation; the query client lives as long as the tab
const soundAllowed = new WeakSet<QueryClient>();

export function usePlayerAudioValue(host: AudioHost): {
    value: PlayerAudioValue;
    audioRef: (el: HTMLAudioElement | null) => void;
} {
    const {
        campaignId,
        isDM,
        silent = false,
        readOnly = false,
        readLibrary = isDM,
    } = host;

    const queryClient = useQueryClient();

    // browsers allow sound only after a gesture: one click per tab, again if playback is refused
    const [unlocked, setUnlocked] = useState(() =>
        soundAllowed.has(queryClient)
    );

    const { audio, clockOffsetMs } = useAudioState({ host, unlocked });

    const basePrefs = useAudioPrefs();

    const prefs = useMemo(
        () => (silent ? { ...basePrefs, muted: true } : basePrefs),
        [silent, basePrefs]
    );

    const control = useAudioControl(host);

    const library = useMusicLibrary(campaignId, undefined, readLibrary);

    const track = audio?.track ?? null;

    const relock = useCallback(() => {
        soundAllowed.delete(queryClient);
        setUnlocked(false);
    }, [queryClient]);

    const media = useAudioElementSync({
        src: track?.kind === 'file' ? track.url : null,
        state: audio,
        clockOffsetMs: clockOffsetMs ?? 0,
        unlocked,
        volume: prefs.volume,
        muted: prefs.muted,
        onBlocked: relock,
    });

    const { prime, failed } = media;

    const unlock = useCallback(() => {
        prime();
        soundAllowed.add(queryClient);
        setUnlocked(true);
    }, [prime, queryClient]);

    const dm = useMemo(
        () =>
            control
                ? {
                      control,
                      library,
                      musicHref: `/campaigns/${campaignId}/dm/music`,
                      readOnly,
                  }
                : null,
        [control, library, campaignId, readOnly]
    );

    const [status, setStatus] = useState<YoutubeStatus>({
        needsTap: false,
        failed: false,
    });

    const report = useCallback(
        (next: YoutubeStatus) =>
            setStatus((prev) =>
                prev.needsTap === next.needsTap && prev.failed === next.failed
                    ? prev
                    : next
            ),
        []
    );

    const value = useMemo(
        () => ({
            state: audio,
            clockOffsetMs: clockOffsetMs ?? 0,
            sound: { unlocked, unlock, failed },
            prefs,
            dm,
            youtube: { ...status, report },
        }),
        [audio, clockOffsetMs, unlocked, unlock, failed, prefs, dm, status, report]
    );

    return { value, audioRef: media.ref };
}

export function usePlayerAudio(): PlayerAudioValue {
    const value = useContext(AudioPlayerContext);

    if (!value) throw new Error('usePlayerAudio: missing AudioPlayerContext');

    return value;
}
