'use client';

import { useSyncExternalStore } from 'react';

const listeners = new Set<() => void>();

let open = false;

const subscribe = (onChange: () => void) => {
    listeners.add(onChange);

    return () => listeners.delete(onChange);
};

const setOpen = (value: boolean) => {
    if (open === value) return;

    open = value;

    listeners.forEach((l) => l());
};

/** Phone DM drawer state lives in memory only, so it never overwrites the persisted desktop `drawerOpen`. */
export function usePhoneDmDrawer() {
    const current = useSyncExternalStore(
        subscribe,
        () => open,
        () => false
    );

    return { open: current, setOpen };
}
