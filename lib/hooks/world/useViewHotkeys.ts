'use client';

import { useEffect } from 'react';

import type { WorldMode } from './useMapDrawing';

import { isTyping } from '@/lib/utils/world/is-typing';

export const VIEW_HOTKEYS = {
    tree: 'T',
    layers: 'L',
    build: 'B',
    play: 'G',
    eyes: 'H',
} as const;

export type ViewHotkey = keyof typeof VIEW_HOTKEYS;

// the Ukrainian letters sit on the same physical keys
const BY_KEY: Record<string, ViewHotkey> = {
    t: 'tree',
    е: 'tree',
    l: 'layers',
    д: 'layers',
    b: 'build',
    и: 'build',
    g: 'play',
    п: 'play',
    h: 'eyes',
    р: 'eyes',
};

export function useViewHotkeys(
    enabled: boolean,
    run: (key: ViewHotkey) => void
) {
    useEffect(() => {
        if (!enabled) return;

        const onKey = (e: KeyboardEvent) => {
            if (
                isTyping(e.target) ||
                e.metaKey ||
                e.ctrlKey ||
                e.altKey ||
                e.repeat ||
                (e.target instanceof Element &&
                    e.target.closest('[role=dialog]'))
            )
                return;

            const key = BY_KEY[e.key.toLowerCase()];

            if (key) run(key);
        };

        window.addEventListener('keydown', onKey);

        return () => window.removeEventListener('keydown', onKey);
    }, [enabled, run]);
}

export const modeOfHotkey = (key: ViewHotkey): WorldMode | null =>
    key === 'build' || key === 'play' ? key : null;
