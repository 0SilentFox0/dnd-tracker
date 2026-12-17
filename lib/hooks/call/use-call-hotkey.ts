'use client';

import { useEffect, useRef } from 'react';

import { CALL_MUTE_KEY } from '@/lib/constants/call';
import { shortcutBlocked } from '@/lib/hooks/common/shortcut-guard';

let suppressed = 0;

export const callHotkeySuppressed = () => suppressed > 0;

export function useSuppressCallHotkey(active = true): void {
    useEffect(() => {
        if (!active) return;

        suppressed++;

        return () => void suppressed--;
    }, [active]);
}

export function useCallMuteHotkey(enabled: boolean, toggle: () => void): void {
    const latest = useRef(toggle);

    useEffect(() => {
        latest.current = toggle;
    });

    useEffect(() => {
        if (!enabled) return;

        const onKey = (e: KeyboardEvent) => {
            if (
                e.code !== CALL_MUTE_KEY ||
                e.repeat ||
                callHotkeySuppressed() ||
                shortcutBlocked(e)
            )
                return;

            latest.current();
        };

        window.addEventListener('keydown', onKey);

        return () => window.removeEventListener('keydown', onKey);
    }, [enabled]);
}
