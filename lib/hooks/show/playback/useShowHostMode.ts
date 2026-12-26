'use client';

import { useCallback } from 'react';

import { createStorageValue, useStorageValue } from '@/lib/hooks/common';

export type ShowHostMode = 'host' | 'clean';

const store = createStorageValue<ShowHostMode>('show-host-mode', 'host', {
    parse: (raw) => (raw === 'clean' ? 'clean' : 'host'),
    serialize: (v) => v,
});

export function useShowHostMode() {
    const mode = useStorageValue(store, 'host');

    const set = useCallback((m: ShowHostMode) => store.set(m), []);

    const toggle = useCallback(
        () => store.set(store.get() === 'clean' ? 'host' : 'clean'),
        []
    );

    return { mode, set, toggle };
}
