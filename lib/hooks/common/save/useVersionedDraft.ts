'use client';

import { useCallback } from 'react';

import type { DraftState } from './draft-machine';
import { useDraftMachine } from './useDraftMachine';

export type { DraftState } from './draft-machine';

export interface DraftStatus {
    state: DraftState;
    error: string | null;
    readOnly: boolean;
}

/** An autosaved draft whose API takes only the changed fields. */
export function useVersionedDraft<V extends object, R>({
    initial,
    io,
    autosaveMs,
    text,
}: {
    initial: { values: V; version: number; readOnly: boolean };
    io: {
        write: (patch: Partial<V> & { expectedVersion: number }) => Promise<R>;
        read: () => Promise<R>;
        valuesOf: (response: R) => V;
        versionOf: (response: R) => number;
        onSaved: (response: R) => void;
        onReloaded: (response: R) => void;
    };
    autosaveMs: number;
    text: { notSaved: string; reloadFailed: string };
}) {
    const { readOnly } = initial;

    const { machine, values, state, error } = useDraftMachine<V, R>(initial, {
        io: {
            write: ({ patch, expectedVersion }) =>
                io.write({ expectedVersion, ...patch }),
            versionOf: io.versionOf,
            onSaved: io.onSaved,
            read: async () => {
                const fresh = await io.read();

                io.onReloaded(fresh);

                return {
                    values: io.valuesOf(fresh),
                    version: io.versionOf(fresh),
                };
            },
        },
        autosaveMs,
        text,
    });

    const edit = useCallback(
        (patch: Partial<V>) => {
            if (!readOnly) machine.edit(patch);
        },
        [machine, readOnly]
    );

    return {
        values,
        edit,
        status: {
            state,
            error: error?.message ?? null,
            readOnly,
        } satisfies DraftStatus,
        actions: { flush: machine.flush, reload: machine.reload },
    };
}
