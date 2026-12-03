'use client';

import { useSyncExternalStore } from 'react';

export interface StorageValue<T> {
    get(): T;
    set(value: T): void;
    subscribe(onChange: () => void): () => void;
}

export interface StorageCodec<T> {
    parse(raw: string | null): T;
    /** `null` removes the key. */
    serialize(value: T): string | null;
}

/**
 * A value kept in localStorage. It is cached and re-read only on `set` or a `storage` event from another
 * tab, so a snapshot read on every render never touches localStorage.
 */
export function createStorageValue<T>(
    key: string,
    defaultValue: T,
    codec: StorageCodec<T>,
    storage: 'local' | 'session' = 'local'
): StorageValue<T> {
    const area = () =>
        storage === 'session' ? window.sessionStorage : window.localStorage;

    const listeners = new Set<() => void>();

    let cached: T | undefined;

    let loaded = false;

    let unheard = false;

    const read = () => {
        try {
            return codec.parse(area().getItem(key));
        } catch {
            return defaultValue;
        }
    };

    const notify = () => listeners.forEach((l) => l());

    const onStorage = (e: StorageEvent) => {
        if (
            (e.storageArea && e.storageArea !== area()) ||
            (e.key !== null && e.key !== key)
        )
            return;

        cached = read();
        loaded = true;
        notify();
    };

    return {
        get() {
            if (!loaded) {
                cached = read();
                loaded = true;
            }

            return cached as T;
        },
        set(value) {
            // via parse, so the cache and storage hold the same normalized (clamped) value another tab will read
            cached = codec.parse(codec.serialize(value));
            loaded = true;

            try {
                const raw = codec.serialize(cached);

                if (raw === null) area().removeItem(key);
                else area().setItem(key, raw);
            } catch {
                // private mode: the value just won't persist
            }

            notify();
        },
        subscribe(onChange) {
            if (!listeners.size) {
                // Another tab may have changed the value while nobody listened for `storage` events.
                if (unheard) loaded = false;

                if (storage === 'local')
                    window.addEventListener('storage', onStorage);
            }

            listeners.add(onChange);

            return () => {
                listeners.delete(onChange);

                if (!listeners.size) {
                    if (storage === 'local')
                        window.removeEventListener('storage', onStorage);

                    unheard = true;
                }
            };
        },
    };
}

const flagCodec = (defaultValue: boolean): StorageCodec<boolean> => ({
    parse: (raw) =>
        raw === 'on' ? true : raw === 'off' ? false : defaultValue,
    serialize: (v) => (v ? 'on' : 'off'),
});

/** "on"/"off" */
export function createStorageFlag(
    key: string,
    defaultValue: boolean
): StorageValue<boolean> {
    return createStorageValue(key, defaultValue, flagCodec(defaultValue));
}

/** Per-window flag (sessionStorage); defaults to false, no cross-tab sync. */
export function createSessionFlag(key: string): StorageValue<boolean> {
    return createStorageValue(key, false, flagCodec(false), 'session');
}

export function createStorageNumber(
    key: string,
    defaultValue: number,
    clamp: (v: number) => number = (v) => v
): StorageValue<number> {
    return createStorageValue(key, defaultValue, {
        parse: (raw) => {
            const n = raw === null ? NaN : Number(raw);

            return Number.isFinite(n) ? clamp(n) : defaultValue;
        },
        serialize: String,
    });
}

/** One cached store per dynamic key (per battle, per map): `store(key)` returns the same instance each time. */
export function createKeyedStorage<T>(
    make: (key: string) => StorageValue<T>
): (key: string) => StorageValue<T> {
    const stores = new Map<string, StorageValue<T>>();

    return (key) => {
        if (typeof window === 'undefined') return make(key);

        let store = stores.get(key);

        if (!store) {
            store = make(key);
            stores.set(key, store);
        }

        return store;
    };
}

export function useStorageValue<T>(store: StorageValue<T>, serverValue: T): T {
    return useSyncExternalStore(store.subscribe, store.get, () => serverValue);
}
