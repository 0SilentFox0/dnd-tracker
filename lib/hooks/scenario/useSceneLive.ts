'use client';

import type { ScenarioPlay } from './useScenarioPlay';

import { usePlayerAudio } from '@/lib/hooks/audio';

export function useNextRow(play: ScenarioPlay): () => void {
    return () => {
        if (!play.nextRow) return;

        play.showSlide(play.nextRow);
        play.locateRow(play.nextRow.id);
    };
}

/** There is no per-player mute on the server: this pauses the shared playback for everyone. */
export function useSharedSound() {
    const { state, dm } = usePlayerAudio();

    const on = !!state?.playing;

    const disabled = !state?.trackId || !dm;

    const toggle = () => {
        if (!disabled) dm?.control.send({ action: on ? 'pause' : 'resume' });
    };

    return { on, disabled, toggle };
}
