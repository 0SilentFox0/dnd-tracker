'use client';

import { useEffect, useRef } from 'react';

import { EDITOR_HOTKEYS } from '@/lib/constants/editor-hotkeys';
import { matchesChord } from '@/lib/utils/common/browser/hotkey';

/** Mod+S anywhere on the page saves instead of opening the browser's save dialog. */
export function useSaveHotkey(save: () => void): void {
    const latest = useRef(save);

    useEffect(() => {
        latest.current = save;
    });

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (!matchesChord(e, EDITOR_HOTKEYS.save)) return;

            e.preventDefault();

            if (!e.repeat) latest.current();
        };

        window.addEventListener('keydown', onKey, true);

        return () => window.removeEventListener('keydown', onKey, true);
    }, []);
}
