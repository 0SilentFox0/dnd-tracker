'use client';

import { useEffect, useRef } from 'react';

import { CALL_MUTE_KEY } from '@/lib/constants/media/call';
import { shortcutBlocked, singleKeysSuppressed } from '@/lib/hooks/common';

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
                singleKeysSuppressed() ||
                shortcutBlocked(e)
            )
                return;

            latest.current();
        };

        window.addEventListener('keydown', onKey);

        return () => window.removeEventListener('keydown', onKey);
    }, [enabled]);
}
