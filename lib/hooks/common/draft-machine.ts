import { createExternalStore } from './external-store';

import { ApiError } from '@/lib/api/client';
import { storedAs } from '@/lib/utils/common/stored-as';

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

const draftErrorOf = (e: unknown, notSaved: string): DraftError =>
    e instanceof ApiError && (e.status === 400 || e.status === 413)
        ? { message: e.message, retryable: false }
        : { message: notSaved, retryable: true };

/** The shown values against the version the server has: which keys are unsaved, whether they conflict. */
function createDraftDocument<V extends object>(initial: VersionedValues<V>) {
    const store = createExternalStore<Snapshot<V>>({
        values: initial.values,
        state: 'saved',
        error: null,
    });

    let { version, values: stored } = initial;

    // writes of `version` whose answer got lost: the server may have taken one of them
    let lost: Partial<V>[] = [];

    let unsaved = new Set<keyof V>();

    // implies unsaved keys; only `adopt` ends it
    let conflict = false;

    const show = (next: Partial<Snapshot<V>>) =>
        store.set((shown) => ({ ...shown, ...next }));

    return {
        store,
        show,
        version: () => version,
        /** The server has `next`: the version it had before, changed by `change`. */
        moveTo: (next: number, change: (values: V) => V) => {
            version = next;
            stored = change(stored);
            lost = [];
        },
        lose: (patch: Partial<V>) => {
            lost.push(patch);
        },
        hasLost: () => lost.length > 0,
        /** True when `found` is one lost write and nothing else: then it is ours, and the draft goes on from it. */
        cameThrough: (found: VersionedValues<V>) => {
            const ours =
                found.version === version + 1 &&
                lost.some((patch) =>
                    storedAs({ ...stored, ...patch }, found.values)
                );

            if (ours) {
                ({ version, values: stored } = found);
                lost = [];
            }

            return ours;
        },
        hasUnsaved: () => unsaved.size > 0,
        inConflict: () => conflict,
        enterConflict: () => {
            conflict = true;
            lost = [];
            show({ state: 'conflict' });
        },
        adopt: (fresh: VersionedValues<V>) => {
            ({ version, values: stored } = fresh);
            lost = [];
            unsaved = new Set();
            conflict = false;
            show({ values: fresh.values, state: 'saved', error: null });
        },
        put: (patch: Partial<V>) => {
            for (const key of Object.keys(patch)) unsaved.add(key as keyof V);

            show({ values: { ...store.get().values, ...patch } });
        },
        /** Hands the unsaved keys to a write; `putBack` when it did not save them. */
        take: () => {
            const keys = unsaved;

            unsaved = new Set();

            return {
                keys,
                putBack: () => {
                    unsaved = new Set([...keys, ...unsaved]);
                },
            };
        },
    };
}

/** Autosaved draft of a server document guarded by an optimistic `expectedVersion`. */
export function createDraftMachine<V extends object, R>(
    initial: VersionedValues<V>,
    initialOptions: DraftOptions<V, R>
) {
    const draft = createDraftDocument(initial);

    const { store, show } = draft;

    let options = initialOptions;

    let inFlight: Promise<void> | null = null;

    let timer: ReturnType<typeof setTimeout> | null = null;

    // one repeat per edit: a longer outage waits for the DM
    let repeated = false;

    // the user chose to leave without this text: only a new edit or an explicit flush writes it
    let abandoned = false;

    const cancelTimer = () => {
        if (timer) clearTimeout(timer);

        timer = null;
    };

    const flushIn = (ms: number) => {
        cancelTimer();
        timer = setTimeout(() => void flush(), ms);
    };

    const enterConflict = () => {
        cancelTimer();
        draft.enterConflict();
    };

    // a write under way may be the author of the newer version: judged when it ends
    const sync = () => {
        const remote = options.io.remote?.();

        if (!remote || inFlight || remote.version <= draft.version()) return;

        if (draft.cameThrough(remote)) {
            show({ state: 'dirty', error: null });

            if (!abandoned) flushIn(options.autosaveMs);
        } else if (draft.hasUnsaved()) enterConflict();
        else draft.adopt(remote);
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
            error: draftErrorOf(e, options.text.notSaved),
        });

        if (status === null && !repeated && !abandoned) {
            repeated = true;
            flushIn(DRAFT_RETRY_MS);
        }
    };

    const save = async (): Promise<void> => {
        const { values } = store.get();

        const sent = draft.take();

        const patch = pick(values, sent.keys);

        show({ state: 'saving', error: null });

        try {
            const response = await options.io.write({
                patch,
                values,
                expectedVersion: draft.version(),
            });

            const next = options.io.versionOf(response);

            if ((options.io.remote?.()?.version ?? next) > next) {
                sent.putBack();
                enterConflict();

                return;
            }

            draft.moveTo(next, (before) => ({ ...before, ...patch }));
            options.io.onSaved(response, values);
            show({ state: draft.hasUnsaved() ? 'dirty' : 'saved' });
        } catch (e) {
            sent.putBack();

            const status = statusOf(e);

            if (status === 409 && draft.hasLost()) {
                let found: VersionedValues<V>;

                try {
                    found = await options.io.read();
                } catch (unread) {
                    // says nothing about who wrote: asked again with the next write
                    fail(unread);

                    return;
                }

                if (draft.cameThrough(found)) return save();
            }

            if (status === null || status >= 500) draft.lose(patch);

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

        if (draft.hasUnsaved() && !draft.inConflict()) {
            inFlight = save().finally(() => {
                inFlight = null;
                sync();
            });
            await inFlight;
        }

        return !draft.hasUnsaved();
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
        hasUnsaved: () => draft.hasUnsaved() || !!inFlight,
        edit: (patch: Partial<V>) => {
            draft.put(patch);

            if (draft.inConflict()) return;

            show({ state: 'dirty' });
            repeated = false;
            abandoned = false;
            flushIn(options.autosaveMs);
        },
        reload: async () => {
            await settle();

            try {
                draft.adopt(await options.io.read());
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
            // the task moves the version on: a lost write is settled before it
            if (draft.hasLost()) await flush();

            while (inFlight) await inFlight;

            let release = () => {};

            inFlight = new Promise<void>((resolve) => {
                release = resolve;
            });

            try {
                return await task({
                    values: store.get().values,
                    version: draft.version(),
                });
            } finally {
                inFlight = null;
                release();
                sync();
            }
        },
        /** Takes over a version our own write produced, with what it changed. */
        rebase: (next: number, change: (values: V) => V) => {
            draft.moveTo(next, change);
            show({ values: change(store.get().values) });
        },
    };
}
