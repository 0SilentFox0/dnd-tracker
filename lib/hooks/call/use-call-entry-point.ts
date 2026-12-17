'use client';

import { useEffect, useSyncExternalStore } from 'react';

let count = 0;

const listeners = new Set<() => void>();

const emit = () => listeners.forEach((l) => l());

const subscribe = (l: () => void) => {
    listeners.add(l);

    return () => void listeners.delete(l);
};

export function useCallEntryPoint(enabled = true) {
    useEffect(() => {
        if (!enabled) return;

        count++;
        emit();

        return () => {
            count--;
            emit();
        };
    }, [enabled]);
}

export function useHasCallEntryPoint(): boolean {
    return useSyncExternalStore(
        subscribe,
        () => count > 0,
        () => false
    );
}
