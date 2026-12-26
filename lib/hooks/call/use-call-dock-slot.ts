'use client';

import { useCallback, useEffect, useRef } from 'react';

import { createExternalStore, useStore } from '@/lib/hooks/common';
import type { CallDockVariant } from '@/types/media/call';

type Slot = {
    id: number;
    el: HTMLElement | null;
    variant: CallDockVariant;
};

let nextId = 0;

const stack = createExternalStore<Slot[]>([]);

function upsert(id: number, el: HTMLElement | null, variant: CallDockVariant) {
    stack.set((all) => [...all.filter((s) => s.id !== id), { id, el, variant }]);
}

function remove(id: number) {
    stack.set((all) => (all.some((s) => s.id === id) ? all.filter((s) => s.id !== id) : all));
}

function removeNone(id: number) {
    if (stack.get().some((s) => s.id === id && s.variant === 'none')) remove(id);
}

const top = (all: Slot[]): Slot | null => all[all.length - 1] ?? null;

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
    return useStore(stack, top, null);
}
