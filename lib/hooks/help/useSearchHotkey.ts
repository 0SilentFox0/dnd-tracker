'use client';

import { useEffect, useRef } from 'react';

import {
    searchEscape,
    searchWindow,
    useSearchWindowOpen,
} from './search-window';

import { matchesChord } from '@/lib/utils/common/browser/hotkey';

/** Call once, from the root: being the first `window` capture listener keeps the panels underneath open. */
export function useSearchHotkey(enabled: boolean) {
    const open = useSearchWindowOpen();

    const latest = useRef({ enabled, open });

    useEffect(() => {
        latest.current = { enabled, open };
    });

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (!latest.current.enabled) return;

            const chord = matchesChord(e, 'Mod-k');

            if (!chord && !(e.key === 'Escape' && latest.current.open)) return;

            e.preventDefault();
            e.stopImmediatePropagation();

            if (e.repeat) return;

            if (chord) searchWindow.toggle();
            else if (!searchEscape.take()) searchWindow.close();
        };

        window.addEventListener('keydown', onKey, true);

        return () => window.removeEventListener('keydown', onKey, true);
    }, []);
}
