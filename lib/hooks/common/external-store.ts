'use client';

import { useSyncExternalStore } from 'react';

export interface ExternalStore<T> {
    get(): T;
    set(next: T | ((prev: T) => T)): void;
    subscribe(onChange: () => void): () => void;
}

/** A tiny module-level store read through `useStore`; `set` skips notifying when the value is unchanged. */
export function createExternalStore<T>(initial: T): ExternalStore<T> {
    let value = initial;

    const listeners = new Set<() => void>();

    return {
        get: () => value,
        set(next) {
            const resolved =
                typeof next === 'function'
                    ? (next as (prev: T) => T)(value)
                    : next;

            if (Object.is(resolved, value)) return;

            value = resolved;
            listeners.forEach((l) => l());
        },
        subscribe(onChange) {
            listeners.add(onChange);

            return () => void listeners.delete(onChange);
        },
    };
}

export function useStore<T, S = T>(
    store: ExternalStore<T>,
    select: (value: T) => S = (v) => v as unknown as S,
    serverValue?: S
): S {
    return useSyncExternalStore(
        store.subscribe,
        () => select(store.get()),
        () => serverValue ?? select(store.get())
    );
}
