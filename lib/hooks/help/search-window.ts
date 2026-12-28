'use client';

import { createExternalStore, useStore } from '@/lib/hooks/common/external-store';

const store = createExternalStore(false);

export const searchWindow = {
    open: () => store.set(true),
    close: () => store.set(false),
    toggle: () => store.set((open) => !open),
};

const layers: (() => void)[] = [];

/** What opens inside the window takes Esc before the window does */
export const searchEscape = {
    hold: (close: () => void) => {
        layers.push(close);

        return () => {
            layers.splice(layers.lastIndexOf(close), 1);
        };
    },
    take: () => {
        const close = layers.at(-1);

        close?.();

        return !!close;
    },
};

export const useSearchWindowOpen = () => useStore(store, (open) => open, false);
