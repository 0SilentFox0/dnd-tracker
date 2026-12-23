'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { useUnsavedChangesGuard } from './useUnsavedChangesGuard';

import { ApiError } from '@/lib/api/client';

export type DraftState = 'saved' | 'dirty' | 'saving' | 'error' | 'conflict';

export interface DraftStatus {
    state: DraftState;
    error: string | null;
    readOnly: boolean;
}

type DraftRef<V> = {
    values: V;
    pending: Partial<V>;
    version: number;
    conflict: boolean;
    inFlight: Promise<void> | null;
    timer: ReturnType<typeof setTimeout> | null;
};

const hasPending = (r: { pending: object }) =>
    Object.keys(r.pending).length > 0;

async function settle(r: { timer: ReturnType<typeof setTimeout> | null; inFlight: Promise<void> | null }) {
    if (r.timer) clearTimeout(r.timer);

    r.timer = null;

    while (r.inFlight) await r.inFlight;
}

/** Autosaved draft of a server document guarded by an optimistic `expectedVersion`. */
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

    const ioRef = useRef(io);

    const textRef = useRef(text);

    useEffect(() => {
        ioRef.current = io;
        textRef.current = text;
    });

    const [values, setValues] = useState(initial.values);

    const [state, setState] = useState<DraftState>('saved');

    const [error, setError] = useState<string | null>(null);

    const ref = useRef<DraftRef<V>>({
        values,
        pending: {},
        version: initial.version,
        conflict: false,
        inFlight: null,
        timer: null,
    });

    const save = useCallback(async () => {
        const r = ref.current;

        const sent = r.pending;

        r.pending = {};
        setError(null);
        setState('saving');

        try {
            const saved = await ioRef.current.write({
                expectedVersion: r.version,
                ...sent,
            });

            r.version = ioRef.current.versionOf(saved);
            ioRef.current.onSaved(saved);
            setState(hasPending(r) ? 'dirty' : 'saved');
        } catch (e) {
            r.pending = { ...sent, ...r.pending };

            if (e instanceof ApiError && e.status === 409) {
                r.conflict = true;
                setState('conflict');

                return;
            }

            setError(
                e instanceof ApiError && (e.status === 400 || e.status === 413)
                    ? e.message
                    : textRef.current.notSaved
            );
            setState('error');
        }
    }, []);

    const flush = useCallback(async (): Promise<boolean> => {
        const r = ref.current;

        await settle(r);

        if (hasPending(r) && !r.conflict) {
            r.inFlight = save().finally(() => {
                r.inFlight = null;
            });
            await r.inFlight;
        }

        return !hasPending(r) && !r.conflict;
    }, [save]);

    const edit = useCallback(
        (patch: Partial<V>) => {
            const r = ref.current;

            if (readOnly) return;

            r.values = { ...r.values, ...patch };
            r.pending = { ...r.pending, ...patch };
            setValues(r.values);

            if (r.conflict) return;

            setState('dirty');

            if (r.timer) clearTimeout(r.timer);

            r.timer = setTimeout(() => void flush(), autosaveMs);
        },
        [readOnly, flush, autosaveMs]
    );

    const reload = useCallback(async () => {
        const r = ref.current;

        await settle(r);

        try {
            const fresh = await ioRef.current.read();

            ioRef.current.onReloaded(fresh);
            r.values = ioRef.current.valuesOf(fresh);
            r.pending = {};
            r.version = ioRef.current.versionOf(fresh);
            r.conflict = false;
            setValues(r.values);
            setError(null);
            setState('saved');
        } catch {
            setError(textRef.current.reloadFailed);
        }
    }, []);

    // dirty and saving need no question: leaving flushes them
    useUnsavedChangesGuard(state === 'error' || state === 'conflict');

    useEffect(() => {
        const warn = (e: BeforeUnloadEvent) => {
            if (hasPending(ref.current) || ref.current.inFlight)
                e.preventDefault();
        };

        window.addEventListener('beforeunload', warn);

        return () => {
            window.removeEventListener('beforeunload', warn);
            void flush();
        };
    }, [flush]);

    return {
        values,
        edit,
        status: { state, error, readOnly } satisfies DraftStatus,
        actions: { flush, reload },
    };
}
