import { createExternalStore } from './external-store';

import { ApiError } from '@/lib/api/client';

export const DRAFT_RETRY_MS = 5000;

export type DraftState = 'saved' | 'dirty' | 'saving' | 'error' | 'conflict';

export type DraftError = { message: string; retryable: boolean };

export interface VersionedValues<V> {
    values: V;
    version: number;
}

export interface DraftOptions<V extends object, R> {
    io: {
        /** Gets both the changed keys and the whole document: the API decides which it takes. */
        write: (sent: {
            patch: Partial<V>;
            values: V;
            expectedVersion: number;
        }) => Promise<R>;
        versionOf: (response: R) => number;
        onSaved: (response: R, sent: V) => void;
        read: () => Promise<VersionedValues<V>>;
        /** What other writers have left so far; `sync` compares the draft with it. */
        remote?: () => VersionedValues<V> | null;
        onRejectedVersion?: () => void;
    };
    autosaveMs: number;
    text: { notSaved: string; reloadFailed: string };
}

interface Snapshot<V> {
    values: V;
    state: DraftState;
    error: DraftError | null;
}

const pick = <V extends object>(values: V, keys: Set<keyof V>) =>
    Object.fromEntries(
        [...keys].map((key) => [key, values[key]])
    ) as Partial<V>;

const statusOf = (e: unknown) => (e instanceof ApiError ? e.status : null);

/** Autosaved draft of a server document guarded by an optimistic `expectedVersion`. */
export function createDraftMachine<V extends object, R>(
    initial: VersionedValues<V>,
    initialOptions: DraftOptions<V, R>
) {
    const store = createExternalStore<Snapshot<V>>({
        values: initial.values,
        state: 'saved',
        error: null,
    });

    let options = initialOptions;

    let { version } = initial;

    let unsaved = new Set<keyof V>();

    // implies unsaved keys; only `adopt` ends it
    let conflict = false;

    let inFlight: Promise<void> | null = null;

    let timer: ReturnType<typeof setTimeout> | null = null;

    // one repeat per edit: a longer outage waits for the DM
    let repeated = false;

    // the user chose to leave without this text: only a new edit or an explicit flush writes it
    let abandoned = false;

    const show = (next: Partial<Snapshot<V>>) =>
        store.set((shown) => ({ ...shown, ...next }));

    const cancelTimer = () => {
        if (timer) clearTimeout(timer);

        timer = null;
    };

    const flushIn = (ms: number) => {
        cancelTimer();
        timer = setTimeout(() => void flush(), ms);
    };

    const enterConflict = () => {
        conflict = true;
        cancelTimer();
        show({ state: 'conflict' });
    };

    const adopt = (fresh: VersionedValues<V>) => {
        version = fresh.version;
        unsaved = new Set();
        conflict = false;
        show({ values: fresh.values, state: 'saved', error: null });
    };

    // a write under way may be the author of the newer version: judged when it ends
    const sync = () => {
        const remote = options.io.remote?.();

        if (!remote || inFlight || remote.version <= version) return;

        if (unsaved.size) enterConflict();
        else adopt(remote);
    };

    const fail = (e: unknown) => {
        const status = statusOf(e);

        if (status === 409) {
            enterConflict();
            options.io.onRejectedVersion?.();

            return;
        }

        show({
            state: 'error',
            error:
                e instanceof ApiError && (status === 400 || status === 413)
                    ? { message: e.message, retryable: false }
                    : { message: options.text.notSaved, retryable: true },
        });

        if (status === null && !repeated && !abandoned) {
            repeated = true;
            flushIn(DRAFT_RETRY_MS);
        }
    };

    const save = async () => {
        const { values } = store.get();

        const sent = unsaved;

        const keepUnsaved = () => {
            unsaved = new Set([...sent, ...unsaved]);
        };

        unsaved = new Set();
        show({ state: 'saving', error: null });

        try {
            const response = await options.io.write({
                patch: pick(values, sent),
                values,
                expectedVersion: version,
            });

            const next = options.io.versionOf(response);

            if ((options.io.remote?.()?.version ?? next) > next) {
                keepUnsaved();
                enterConflict();

                return;
            }

            version = next;
            options.io.onSaved(response, values);
            show({ state: unsaved.size ? 'dirty' : 'saved' });
        } catch (e) {
            keepUnsaved();
            fail(e);
        }
    };

    const settle = async () => {
        cancelTimer();

        while (inFlight) await inFlight;
    };

    const flush = async (): Promise<boolean> => {
        cancelTimer();

        // not `settle`: of two waiting calls the second must see the write the first one starts
        while (inFlight) await inFlight;

        if (unsaved.size && !conflict) {
            inFlight = save().finally(() => {
                inFlight = null;
                sync();
            });
            await inFlight;
        }

        return !unsaved.size;
    };

    return {
        store,
        configure: (next: DraftOptions<V, R>) => {
            options = next;
        },
        flush,
        sync,
        abandon: () => {
            abandoned = true;
            cancelTimer();
        },
        /** The last write of a draft that is going away. */
        leave: () => {
            if (!abandoned) void flush();
        },
        hasUnsaved: () => unsaved.size > 0 || !!inFlight,
        edit: (patch: Partial<V>) => {
            for (const key of Object.keys(patch)) unsaved.add(key as keyof V);

            show({ values: { ...store.get().values, ...patch } });

            if (conflict) return;

            show({ state: 'dirty' });
            repeated = false;
            abandoned = false;
            flushIn(options.autosaveMs);
        },
        reload: async () => {
            await settle();

            try {
                adopt(await options.io.read());
            } catch {
                show({
                    error: {
                        message: options.text.reloadFailed,
                        retryable: false,
                    },
                });
            }
        },
        note: (message: string) =>
            show({ error: { message, retryable: false } }),
        /** Runs a task that writes the same document; autosave waits for it. */
        hold: async <T>(
            task: (now: VersionedValues<V>) => Promise<T>
        ): Promise<T> => {
            while (inFlight) await inFlight;

            let release = () => {};

            inFlight = new Promise<void>((resolve) => {
                release = resolve;
            });

            try {
                return await task({ values: store.get().values, version });
            } finally {
                inFlight = null;
                release();
                sync();
            }
        },
        /** Takes over a version our own write produced, with what it changed. */
        rebase: (next: number, change: (values: V) => V) => {
            version = next;
            show({ values: change(store.get().values) });
        },
    };
}
