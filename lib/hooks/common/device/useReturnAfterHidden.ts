'use client';

import { useEffect, useEffectEvent } from 'react';

export const RESYNC_AFTER_HIDDEN_MS = 15_000;

/** Runs when the tab comes back after being hidden longer than the resync threshold */
export function useReturnAfterHidden(onReturn: () => void) {
    const returned = useEffectEvent(onReturn);

    useEffect(() => {
        if (typeof document === 'undefined') return;

        let hiddenAt: number | null = null;

        const onVisibility = () => {
            if (document.visibilityState === 'hidden') {
                hiddenAt = Date.now();

                return;
            }

            if (
                hiddenAt !== null &&
                Date.now() - hiddenAt > RESYNC_AFTER_HIDDEN_MS
            )
                returned();

            hiddenAt = null;
        };

        document.addEventListener('visibilitychange', onVisibility);

        return () =>
            document.removeEventListener('visibilitychange', onVisibility);
    }, []);
}
