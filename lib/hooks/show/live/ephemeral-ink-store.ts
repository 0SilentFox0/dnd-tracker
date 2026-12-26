'use client';

import { useSyncExternalStore } from 'react';

import {
    addChunk,
    expireInk,
    type InkStroke,
    nextInkExpiry,
    withoutStored,
} from '@/lib/utils/show/layers/live-ink';
import type { LiveStroke, ShowEphemeral } from '@/types/media/show-layers';

export type InkEvent = Extract<ShowEphemeral, { type: 'ink' }>;

export interface EphemeralInkSnapshot {
    strokes: readonly InkStroke[];
    strike: { n: number; layerId: string } | null;
}

export interface EphemeralInkStore {
    getSnapshot(): EphemeralInkSnapshot;
    subscribe(l: () => void): () => void;
    receive(e: ShowEphemeral): void;
    local(e: InkEvent): void;
    setSlide(slideId: string | null): void;
    syncStored(stored: readonly LiveStroke[] | undefined): void;
    dispose(): void;
}

const EMPTY: EphemeralInkSnapshot = { strokes: [], strike: null };

export function createEphemeralInkStore(): EphemeralInkStore {
    let snap = EMPTY;

    let slideId: string | null = null;

    let storedIds = new Set<string>();

    let storedCount = 0;

    let timer: ReturnType<typeof setTimeout> | undefined;

    let disposed = false;

    const ownIds = new Set<string>();

    const listeners = new Set<() => void>();

    const schedule = () => {
        if (disposed) return;

        clearTimeout(timer);
        timer = undefined;

        const at = nextInkExpiry(snap.strokes as InkStroke[]);

        if (at === null) return;

        timer = setTimeout(
            () => setStrokes((prev) => expireInk(prev, Date.now())),
            Math.max(0, at - Date.now())
        );
    };

    const commit = (next: EphemeralInkSnapshot) => {
        if (disposed || next === snap) return;

        snap = next;
        schedule();
        listeners.forEach((l) => l());
    };

    const setStrokes = (
        fn: (prev: InkStroke[]) => InkStroke[]
    ): void => {
        const prev = snap.strokes as InkStroke[];

        const next = fn(prev);

        if (next !== prev) commit({ ...snap, strokes: next });
    };

    return {
        getSnapshot: () => snap,
        subscribe(l) {
            listeners.add(l);

            return () => {
                listeners.delete(l);
            };
        },
        receive(e) {
            if (e.slideId !== slideId) return;

            if (e.type === 'strike') {
                commit({
                    ...snap,
                    strike: {
                        n: (snap.strike?.n ?? 0) + 1,
                        layerId: e.layerId,
                    },
                });

                return;
            }

            if (ownIds.has(e.strokeId) || storedIds.has(e.strokeId)) return;

            setStrokes((prev) => addChunk(prev, e, Date.now(), false));
        },
        local(e) {
            ownIds.add(e.strokeId);
            setStrokes((prev) => addChunk(prev, e, Date.now(), true));
        },
        setSlide(next) {
            if (next === slideId) return;

            slideId = next;
            ownIds.clear();
            commit(snap.strokes.length || snap.strike ? EMPTY : snap);
        },
        syncStored(stored) {
            const ids = new Set(stored?.map((s) => s.id));

            const count = stored?.length ?? 0;

            const wiped = storedCount > 0 && count === 0;

            storedIds = ids;
            storedCount = count;
            setStrokes((prev) => {
                const next = wiped
                    ? prev.filter((s) => s.mode === 'laser')
                    : withoutStored(prev, ids);

                return next.length === prev.length ? prev : next;
            });
        },
        dispose() {
            disposed = true;
            clearTimeout(timer);
            timer = undefined;
            listeners.clear();
        },
    };
}

// Selector must return a primitive or a snapshot sub-ref, never a fresh object.
export function useEphemeralInk<T>(
    store: EphemeralInkStore,
    select: (s: EphemeralInkSnapshot) => T
): T {
    return useSyncExternalStore(
        store.subscribe,
        () => select(store.getSnapshot()),
        () => select(EMPTY)
    );
}
