'use client';

import { createContext, useContext, useEffect, useState } from 'react';

export const KeptStateContext = createContext<Map<string, unknown> | null>(null);

export const useKeptStore = () => useState(() => new Map<string, unknown>())[0];

/**
 * `useState` that survives its component moving between the screen and a grid slot, which remounts it.
 * A real close forgets the value: the new copy reads the store while rendering, the old one clears it on commit.
 */
export function useKeptState<T>(key: string | null, initial: T | (() => T)) {
    const store = useContext(KeptStateContext);

    const [value, setValue] = useState<T>(() => {
        if (key && store?.has(key)) return store.get(key) as T;

        return initial instanceof Function ? initial() : initial;
    });

    useEffect(() => {
        if (!key || !store) return;

        store.set(key, value);

        return () => {
            store.delete(key);
        };
    }, [store, key, value]);

    return [value, setValue] as const;
}
