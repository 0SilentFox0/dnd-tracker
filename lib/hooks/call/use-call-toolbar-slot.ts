'use client';

import { useCallback, useSyncExternalStore } from 'react';

let slot: HTMLElement | null = null;

const listeners = new Set<() => void>();

const subscribe = (l: () => void) => {
    listeners.add(l);

    return () => void listeners.delete(l);
};

const set = (el: HTMLElement | null) => {
    slot = el;
    listeners.forEach((l) => l());
};

/** Ref callback for the toolbar element that hosts the battle call button. */
export function useBindCallToolbarSlot(): (el: HTMLElement | null) => void {
    return useCallback((el) => set(el), []);
}

export function useCallToolbarTarget(): HTMLElement | null {
    return useSyncExternalStore(
        subscribe,
        () => slot,
        () => null
    );
}
