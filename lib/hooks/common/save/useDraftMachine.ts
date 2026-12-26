'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';

import {
    createDraftMachine,
    type DraftOptions,
    type VersionedValues,
} from './draft-machine';

import { useUnsavedChangesGuard } from '@/lib/hooks/common/confirm/useUnsavedChangesGuard';

/** A draft machine living as long as the component: leaving writes what is still unsaved. */
export function useDraftMachine<V extends object, R>(
    initial: VersionedValues<V>,
    options: DraftOptions<V, R>
) {
    const [machine] = useState(() => createDraftMachine(initial, options));

    useEffect(() => machine.configure(options));

    const { store } = machine;

    const { values, state, error } = useSyncExternalStore(
        store.subscribe,
        store.get,
        store.get
    );

    // dirty and saving need no question: leaving flushes them
    useUnsavedChangesGuard(
        state === 'error' || state === 'conflict',
        machine.abandon
    );

    useEffect(() => {
        const warn = (e: BeforeUnloadEvent) => {
            if (machine.hasUnsaved()) e.preventDefault();
        };

        window.addEventListener('beforeunload', warn);

        return () => {
            window.removeEventListener('beforeunload', warn);
            machine.leave();
        };
    }, [machine]);

    return { machine, values, state, error };
}
