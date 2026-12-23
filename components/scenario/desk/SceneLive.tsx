'use client';

import type { ReactNode } from 'react';

import { ScreenAnnouncer } from './ScreenAnnouncer';

import { AudioDock } from '@/components/audio/AudioDock';
import { AudioPlayerProvider } from '@/components/audio/AudioPlayerProvider';
import { useNotify, useSuppressSingleKeys } from '@/lib/hooks/common';
import {
    type ScenarioPlay,
    useNextRow,
    useSharedSound,
} from '@/lib/hooks/scenario';
import {
    usePusherShowSync,
    useShowAudioHost,
    useShowKeys,
} from '@/lib/hooks/show';

type Live = { play: ScenarioPlay; playing: boolean };

// inside the provider: M needs the player state
function SceneKeys({ play, playing }: Live) {
    const nextRow = useNextRow(play);

    const sound = useSharedSound();

    // M belongs to the scene here, as on /show: a call must not mute the mic on the same press
    useSuppressSingleKeys(playing);

    useShowKeys(
        playing ? play.control : null,
        { KeyN: nextRow },
        { KeyM: sound.toggle }
    );

    return null;
}

/**
 * The scene's live layer: the only audio host, show keys and show subscription of the page.
 * Stays mounted in edit and focus mode and under sheets; never wrap it conditionally on those.
 * `playing` must be the `enabled` flag given to `useScenarioPlay`.
 */
export function SceneLive({
    campaignId,
    play,
    playing,
    library,
    children,
}: Live & { campaignId: string; library: boolean; children: ReactNode }) {
    const notify = useNotify();

    const host = useShowAudioHost({
        campaignId,
        isDM: true,
        // the track list is only read by the context panel's playlist
        readLibrary: library,
        onFailure: notify,
    });

    // while playing, useScenarioPlay owns the subscription (unsubscribe is not ref-counted)
    usePusherShowSync(campaignId, !playing);

    return (
        <AudioPlayerProvider host={host}>
            <SceneKeys play={play} playing={playing} />
            <AudioDock placement="standby" />
            <ScreenAnnouncer campaignId={campaignId} play={play} />
            {children}
        </AudioPlayerProvider>
    );
}
