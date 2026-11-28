'use client';

import { usePlayerAudio } from './usePlayerAudio';

import { useNow } from '@/lib/hooks/common';
import { audioPosition } from '@/lib/utils/audio/position';

const TICK_MS = 500;

export function useAudioPosition(): {
    positionSec: number;
    durationSec: number;
} | null {
    const { state, clockOffsetMs } = usePlayerAudio();

    const durationSec = state?.track?.durationSec ?? null;

    const playing = !!state?.playing;

    const now = useNow(TICK_MS, playing);

    if (!state?.trackId || !durationSec || durationSec <= 0) return null;

    return {
        positionSec: audioPosition(state, { now, clockOffsetMs, durationSec }),
        durationSec,
    };
}
