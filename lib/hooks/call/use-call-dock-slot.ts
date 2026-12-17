'use client';

import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';

import type { CallDockVariant } from '@/types/call';

type Slot = {
    id: number;
    el: HTMLElement | null;
    variant: CallDockVariant;
};

let stack: Slot[] = [];

let nextId = 0;

const listeners = new Set<() => void>();

const emit = () => listeners.forEach((l) => l());

function upsert(id: number, el: HTMLElement | null, variant: CallDockVariant) {
    const rest = stack.filter((s) => s.id !== id);

    stack = [...rest, { id, el, variant }];
    emit();
}

function remove(id: number) {
    if (!stack.some((s) => s.id === id)) return;

    stack = stack.filter((s) => s.id !== id);
    emit();
}

function removeNone(id: number) {
    if (stack.some((s) => s.id === id && s.variant === 'none')) remove(id);
}

const subscribe = (l: () => void) => {
    listeners.add(l);

    return () => void listeners.delete(l);
};

const top = (): Slot | null => stack[stack.length - 1] ?? null;

export function useCallDockSlot(
    variant: CallDockVariant
): (el: HTMLElement | null) => void {
    const id = useRef<number | null>(null);

    if (id.current === null) id.current = nextId++;

    useEffect(() => {
        if (variant !== 'none') return;

        const mine = id.current as number;

        upsert(mine, null, variant);

        return () => removeNone(mine);
    }, [variant]);

    useEffect(() => {
        const mine = id.current as number;

        return () => remove(mine);
    }, []);

    return useCallback(
        (el: HTMLElement | null) => {
            const mine = id.current as number;

            if (el) upsert(mine, el, variant);
            else if (variant !== 'none') remove(mine);
        },
        [variant]
    );
}

export function useCallDockTarget(): {
    el: HTMLElement | null;
    variant: CallDockVariant;
} | null {
    return useSyncExternalStore(subscribe, top, () => null);
}
