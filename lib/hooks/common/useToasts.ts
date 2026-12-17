'use client';

import {
    type ReactNode,
    useCallback,
    useEffect,
    useId,
    useRef,
    useState,
} from 'react';

import { createExternalStore, useStore } from './external-store';

export interface Toast {
    id: string;
    icon?: ReactNode;
    text: ReactNode;
    href?: string;
    action?: { label: string; onClick(): void };
}

const TOAST_MS = 6_000;

/** Toast keys of every host in push order: only the head is shown, so hosts never overlap. */
const queue = createExternalStore<string[]>([]);

const keyOf = (host: string, id: string) => `${host}:${id}`;

export function useToasts({
    durationMs = TOAST_MS,
}: { durationMs?: number } = {}) {
    const host = useId();

    const [all, setAll] = useState<Toast[]>([]);

    const head = useStore(queue, (keys) => keys[0] ?? null, null);

    const mine = useRef(new Set<string>());

    const dismiss = useCallback(
        (id: string) => {
            const key = keyOf(host, id);

            mine.current.delete(key);
            queue.set((keys) => keys.filter((k) => k !== key));
            setAll((list) => list.filter((t) => t.id !== id));
        },
        [host]
    );

    const push = useCallback(
        (toast: Toast) => {
            const key = keyOf(host, toast.id);

            if (mine.current.has(key)) return;

            mine.current.add(key);
            queue.set((keys) => [...keys, key]);
            setAll((list) => [...list, toast]);
        },
        [host]
    );

    const shown = all.find((t) => keyOf(host, t.id) === head) ?? null;

    const shownId = shown?.id ?? null;

    useEffect(() => {
        if (!shownId) return;

        const timer = setTimeout(() => dismiss(shownId), durationMs);

        return () => clearTimeout(timer);
    }, [shownId, durationMs, dismiss]);

    useEffect(() => {
        const keys = mine.current;

        return () => {
            queue.set((q) => q.filter((k) => !keys.has(k)));
            keys.clear();
        };
    }, []);

    return { toasts: shown ? [shown] : [], push, dismiss };
}
