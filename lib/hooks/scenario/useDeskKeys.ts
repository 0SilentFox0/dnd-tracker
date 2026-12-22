'use client';

import { useEffect, useRef } from 'react';

import {
    chordBlocked,
    shortcutBlocked,
} from '@/lib/hooks/common/shortcut-guard';

export type DeskKeyAction =
    | 'nextSection'
    | 'prevSection'
    | 'nextScene'
    | 'prevScene'
    | 'scenes'
    | 'panel'
    | 'focus'
    | 'edit'
    | 'help';

export type DeskKeyHandlers = Partial<Record<DeskKeyAction, () => void>>;

const BY_CODE: Partial<Record<string, DeskKeyAction>> = {
    KeyJ: 'nextSection',
    KeyK: 'prevSection',
    BracketRight: 'nextScene',
    BracketLeft: 'prevScene',
    KeyT: 'scenes',
    KeyH: 'panel',
    KeyF: 'focus',
    KeyE: 'edit',
};

export function useDeskKeys(handlers: DeskKeyHandlers): void {
    const latest = useRef(handlers);

    useEffect(() => {
        latest.current = handlers;
    });

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            // '?' needs Shift, so it only goes through the chord guard
            const help = e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey;

            const action = help ? 'help' : BY_CODE[e.code];

            const run = action && latest.current[action];

            if (!run || e.repeat) return;

            if (help ? chordBlocked(e) : shortcutBlocked(e)) return;

            e.preventDefault();
            run();
        };

        window.addEventListener('keydown', onKey);

        return () => window.removeEventListener('keydown', onKey);
    }, []);
}
