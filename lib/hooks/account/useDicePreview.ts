'use client';

import { type RefObject, useEffect, useRef } from 'react';

import type { DiceStyle } from '@/types/media/dice-style';

export const DICE_PREVIEW_DEBOUNCE_MS = 400;

export interface DicePreviewStage {
    setStyle(style: DiceStyle): void;
    roll(): void;
    preload(styles: readonly DiceStyle[]): void;
}

export function useDicePreview(
    stage: RefObject<DicePreviewStage | null>,
    draft: DiceStyle
) {
    const first = useRef(true);

    useEffect(() => {
        stage.current?.preload([draft]);

        const delay = first.current ? 0 : DICE_PREVIEW_DEBOUNCE_MS;

        first.current = false;

        const timer = setTimeout(() => stage.current?.setStyle(draft), delay);

        return () => clearTimeout(timer);
    }, [draft, stage]);

    return { roll: () => stage.current?.roll() };
}
