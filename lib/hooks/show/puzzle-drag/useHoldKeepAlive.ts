'use client';

import { useEffect } from 'react';

import type { PuzzleControl } from '../usePuzzleControl';

import { PUZZLE_KEEPALIVE_MS } from '@/lib/constants/media/show';

export function useHoldKeepAlive(
    pieceId: string | null,
    control: PuzzleControl
) {
    useEffect(() => {
        if (!pieceId) return;

        const timer = setInterval(
            () => void control.send({ action: 'puzzleKeepAlive', pieceId }),
            PUZZLE_KEEPALIVE_MS
        );

        return () => clearInterval(timer);
    }, [pieceId, control]);
}
