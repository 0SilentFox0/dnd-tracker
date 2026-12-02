'use client';

import { useCallback, useMemo, useRef, useState } from 'react';

export interface UndoStack<T> {
    canUndo: boolean;
    canRedo: boolean;
    push(entry: T): void;
    undo(counterpart?: T): T | undefined;
    redo(counterpart?: T): T | undefined;
    clear(): void;
    dropRedo(): void;
}

interface Stacks<T> {
    past: T[];
    future: T[];
}

/** Entries are opaque: deltas push the entry itself, snapshots pass the current state as `counterpart`. */
export function useUndoStack<T>({ limit }: { limit: number }): UndoStack<T> {
    const stacks = useRef<Stacks<T>>({ past: [], future: [] });

    const [flags, setFlags] = useState({ canUndo: false, canRedo: false });

    const rerender = useCallback(() => {
        const { past, future } = stacks.current;

        setFlags((f) =>
            f.canUndo === past.length > 0 && f.canRedo === future.length > 0
                ? f
                : { canUndo: past.length > 0, canRedo: future.length > 0 }
        );
    }, []);

    const push = useCallback(
        (entry: T) => {
            const s = stacks.current;

            stacks.current = {
                past: [...s.past, entry].slice(-limit),
                future: [],
            };
            rerender();
        },
        [limit, rerender]
    );

    const undo = useCallback(
        (counterpart?: T) => {
            const s = stacks.current;

            if (s.past.length === 0) return undefined;

            const entry = s.past[s.past.length - 1];

            stacks.current = {
                past: s.past.slice(0, -1),
                future: [...s.future, counterpart ?? entry].slice(-limit),
            };
            rerender();

            return entry;
        },
        [limit, rerender]
    );

    const redo = useCallback(
        (counterpart?: T) => {
            const s = stacks.current;

            if (s.future.length === 0) return undefined;

            const entry = s.future[s.future.length - 1];

            stacks.current = {
                past: [...s.past, counterpart ?? entry].slice(-limit),
                future: s.future.slice(0, -1),
            };
            rerender();

            return entry;
        },
        [limit, rerender]
    );

    const clear = useCallback(() => {
        stacks.current = { past: [], future: [] };
        rerender();
    }, [rerender]);

    const dropRedo = useCallback(() => {
        const s = stacks.current;

        if (s.future.length === 0) return;

        stacks.current = { past: s.past, future: [] };
        rerender();
    }, [rerender]);

    return useMemo(
        () => ({ ...flags, push, undo, redo, clear, dropRedo }),
        [flags, push, undo, redo, clear, dropRedo]
    );
}
