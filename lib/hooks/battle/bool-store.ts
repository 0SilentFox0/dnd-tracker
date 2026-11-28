'use client';

import { useSyncExternalStore } from 'react';

/** In-memory module-level boolean shared across components; `false` on the server. */
export function createBoolStore() {
    let value = false;

    const listeners = new Set<() => void>();

    const subscribe = (l: () => void) => {
        listeners.add(l);

        return () => {
            listeners.delete(l);
        };
    };

    return {
        set(next: boolean) {
            if (value === next) return;

            value = next;
            listeners.forEach((l) => l());
        },
        use: () =>
            useSyncExternalStore(
                subscribe,
                () => value,
                () => false
            ),
    };
}
