'use client';

import { createContext, useContext, useEffect, useState } from 'react';

import { useHudSlot } from '@/lib/utils/common/hud-layout/slot-context';

export const KeptStateContext = createContext<Map<string, unknown> | null>(null);

export const useKeptStore = () => useState(() => new Map<string, unknown>())[0];

interface Kept<T> {
    value: T;
    place: 'inline' | 'slot';
}

/**
 * `useState` that survives its component moving between the screen and a grid slot, which remounts it.
 * A real close forgets the value: the new copy reads the store while rendering, the old one clears it on commit.
 * Only a copy in the other place takes it: a `key` remount where it stood starts clean.
 */
export function useKeptState<T>(key: string | null, initial: T | (() => T)) {
    const store = useContext(KeptStateContext);

    const place = useHudSlot() ? 'slot' : 'inline';

    const [value, setValue] = useState<T>(() => {
        const kept = key ? (store?.get(key) as Kept<T> | undefined) : undefined;

        if (kept && kept.place !== place) return kept.value;

        return initial instanceof Function ? initial() : initial;
    });

    useEffect(() => {
        if (!key || !store) return;

        store.set(key, { value, place });

        return () => {
            store.delete(key);
        };
    }, [store, key, value, place]);

    return [value, setValue] as const;
}
