'use client';

import { useEffect } from 'react';

import { createExternalStore, useStore } from '@/lib/hooks/common';

const entryPoints = createExternalStore(0);

export function useCallEntryPoint(enabled = true) {
    useEffect(() => {
        if (!enabled) return;

        entryPoints.set((n) => n + 1);

        return () => entryPoints.set((n) => n - 1);
    }, [enabled]);
}

export function useHasCallEntryPoint(): boolean {
    return useStore(entryPoints, (n) => n > 0, false);
}
