'use client';

import { useEffect, useRef } from 'react';

import type { WorldMode } from '@/lib/hooks/world/useMapDrawing';
import { isTyping } from '@/lib/utils/common/is-typing';
import { isTerrainEditorOpen } from '@/lib/utils/terrain/editor-open';

export const VIEW_HOTKEYS = {
    tree: 'T',
    layers: 'L',
    build: 'B',
    play: 'G',
    eyes: 'H',
} as const;

export type ViewHotkey = keyof typeof VIEW_HOTKEYS;

// physical keys, so the shortcuts work on any keyboard layout
const BY_CODE: Record<string, ViewHotkey> = {
    KeyT: 'tree',
    KeyL: 'layers',
    KeyB: 'build',
    KeyG: 'play',
    KeyH: 'eyes',
};

export function useViewHotkeys(
    enabled: boolean,
    run: (key: ViewHotkey) => void
) {
    const runRef = useRef(run);

    useEffect(() => {
        runRef.current = run;
    });

    useEffect(() => {
        if (!enabled) return;

        const onKey = (e: KeyboardEvent) => {
            if (
                isTerrainEditorOpen() ||
                isTyping(e.target) ||
                e.metaKey ||
                e.ctrlKey ||
                e.altKey ||
                e.repeat ||
                (e.target instanceof Element &&
                    e.target.closest('[role=dialog]'))
            )
                return;

            const key = BY_CODE[e.code];

            if (key) runRef.current(key);
        };

        window.addEventListener('keydown', onKey);

        return () => window.removeEventListener('keydown', onKey);
    }, [enabled]);
}

export const modeOfHotkey = (key: ViewHotkey): WorldMode | null =>
    key === 'build' || key === 'play' ? key : null;
