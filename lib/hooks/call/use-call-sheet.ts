'use client';

import { useCallback, useSyncExternalStore } from 'react';

let open = false;

const listeners = new Set<() => void>();

const subscribe = (l: () => void) => {
    listeners.add(l);

    return () => void listeners.delete(l);
};

export function useCallSheet(): [boolean, (next: boolean) => void] {
    const value = useSyncExternalStore(
        subscribe,
        () => open,
        () => false
    );

    const set = useCallback((next: boolean) => {
        open = next;
        listeners.forEach((l) => l());
    }, []);

    return [value, set];
}
