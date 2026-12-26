'use client';

import { createStorageValue, useStorageValue } from '@/lib/hooks/common';

type Corner = 'tools' | 'view';

type Stored = Record<Corner, boolean | null>;

const EMPTY: Stored = { tools: null, view: null };

const pick = (value: unknown) => (typeof value === 'boolean' ? value : null);

const store = createStorageValue<Stored>('world-controls-layout', EMPTY, {
    parse(raw) {
        if (!raw) return EMPTY;

        try {
            const data = JSON.parse(raw) as Partial<Stored> | null;

            return { tools: pick(data?.tools), view: pick(data?.view) };
        } catch {
            return EMPTY;
        }
    },
    serialize: JSON.stringify,
});

/**
 * Open state of the two map corner controls. Unset corners follow `defaultOpen`; with `exclusive`
 * (narrow screens) opening one corner closes the other so they never overlap.
 */
export function useWorldControlsLayout(defaultOpen: boolean, exclusive: boolean) {
    const stored = useStorageValue(store, EMPTY);

    const corner = (key: Corner, other: Corner) => ({
        open: stored[key] ?? defaultOpen,
        set: (open: boolean) =>
            store.set({
                ...store.get(),
                [key]: open,
                ...(open && exclusive ? { [other]: false } : {}),
            }),
    });

    return { tools: corner('tools', 'view'), view: corner('view', 'tools') };
}
