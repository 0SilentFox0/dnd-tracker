import { ApiError } from '@/lib/api/client';
import { createExternalStore } from '@/lib/hooks/common/external-store';
import { storedAs } from '@/lib/utils/common/records/stored-as';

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

/** What one machine knows about its writes; the writer below changes it */
interface DraftRun<V extends object, R> {
    draft: ReturnType<typeof createDraftDocument<V>>;
    options: DraftOptions<V, R>;
    // one repeat per edit: a longer outage waits for the DM
    repeated: boolean;
    // the user chose to leave without this text: only a new edit or an explicit flush writes it
    abandoned: boolean;
    flushIn: (ms: number) => void;
    enterConflict: () => void;
}

function failWrite<V extends object, R>(run: DraftRun<V, R>, e: unknown) {
    const status = statusOf(e);

    if (status === 409) {
        run.enterConflict();
        run.options.io.onRejectedVersion?.();

        return;
    }

    run.draft.show({
        state: 'error',
        error: draftErrorOf(e, run.options.text.notSaved),
    });

    if (status === null && !run.repeated && !run.abandoned) {
        run.repeated = true;
        run.flushIn(DRAFT_RETRY_MS);
    }
}

async function writeDraft<V extends object, R>(
    run: DraftRun<V, R>
): Promise<void> {
    const { draft } = run;

    const { show } = draft;

    const { values } = draft.store.get();

    const sent = draft.take();

    const patch = pick(values, sent.keys);

    show({ state: 'saving', error: null });

    try {
        const response = await run.options.io.write({
            patch,
            values,
            expectedVersion: draft.version(),
        });

        const next = run.options.io.versionOf(response);

        if ((run.options.io.remote?.()?.version ?? next) > next) {
            sent.putBack();
            run.enterConflict();

            return;
        }

        draft.moveTo(next, (before) => ({ ...before, ...patch }));
        run.options.io.onSaved(response, values);
        show({ state: draft.hasUnsaved() ? 'dirty' : 'saved' });
    } catch (e) {
        sent.putBack();

        const status = statusOf(e);

        if (status === 409 && draft.hasLost()) {
            let found: VersionedValues<V>;

            try {
                found = await run.options.io.read();
            } catch (unread) {
                // says nothing about who wrote: asked again with the next write
                failWrite(run, unread);

                return;
            }

            if (draft.cameThrough(found)) return writeDraft(run);
        }

        if (status === null || status >= 500) draft.lose(patch);

        failWrite(run, e);
    }
}

/** Autosaved draft of a server document guarded by an optimistic `expectedVersion`. */
export function createDraftMachine<V extends object, R>(
    initial: VersionedValues<V>,
    initialOptions: DraftOptions<V, R>
) {
    const draft = createDraftDocument(initial);

    const { store, show } = draft;

    let inFlight: Promise<void> | null = null;

    let timer: ReturnType<typeof setTimeout> | null = null;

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

    const run: DraftRun<V, R> = {
        draft,
        options: initialOptions,
        repeated: false,
        abandoned: false,
        flushIn,
        enterConflict,
    };

    // a write under way may be the author of the newer version: judged when it ends
    const sync = () => {
        const remote = run.options.io.remote?.();

        if (!remote || inFlight || remote.version <= draft.version()) return;

        if (draft.cameThrough(remote)) {
            show({ state: 'dirty', error: null });

            if (!run.abandoned) flushIn(run.options.autosaveMs);
        } else if (draft.hasUnsaved()) enterConflict();
        else draft.adopt(remote);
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
            inFlight = writeDraft(run).finally(() => {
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
            run.options = next;
        },
        flush,
        sync,
        abandon: () => {
            run.abandoned = true;
            cancelTimer();
        },
        /** The last write of a draft that is going away. */
        leave: () => {
            if (!run.abandoned) void flush();
        },
        hasUnsaved: () => draft.hasUnsaved() || !!inFlight,
        edit: (patch: Partial<V>) => {
            draft.put(patch);

            if (draft.inConflict()) return;

            show({ state: 'dirty' });
            run.repeated = false;
            run.abandoned = false;
            flushIn(run.options.autosaveMs);
        },
        reload: async () => {
            await settle();

            try {
                draft.adopt(await run.options.io.read());
            } catch {
                show({
                    error: {
                        message: run.options.text.reloadFailed,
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
