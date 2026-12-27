'use client';

import { createExternalStore, useStore } from '@/lib/hooks/common/external-store';

const store = createExternalStore(false);

export const searchWindow = {
    open: () => store.set(true),
    close: () => store.set(false),
    toggle: () => store.set((open) => !open),
};

export const useSearchWindowOpen = () => useStore(store, (open) => open, false);
