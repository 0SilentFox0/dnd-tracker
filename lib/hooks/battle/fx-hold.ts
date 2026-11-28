'use client';

import { useSyncExternalStore } from 'react';

let held = false;

const listeners = new Set<() => void>();

export function holdFxQueue(next: boolean) {
    if (held === next) return;

    held = next;
    listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
    listeners.add(l);

    return () => listeners.delete(l);
};

export const useFxHeld = () =>
    useSyncExternalStore(
        subscribe,
        () => held,
        () => false
    );
