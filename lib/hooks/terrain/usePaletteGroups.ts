'use client';

import { createKeyedStorage, createStorageValue, type ItemSection, useStorageValue } from '@/lib/hooks/common';

export const paletteGroupsStore = createKeyedStorage((mode) =>
    createStorageValue<string[] | null>(`terrain-palette-groups:${mode}`, null, {
        parse: (raw) => {
            try {
                const value: unknown = raw ? JSON.parse(raw) : null;

                return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : null;
            } catch {
                return null;
            }
        },
        serialize: (open) => (open ? JSON.stringify(open) : null),
    })
);

interface Args<T, G extends string> {
    mode: string;
    groups: readonly { id: G; items: readonly T[] }[];
    selectedGroup: G | undefined;
}

/**
 * Collapsible palette groups that remember what is open per `mode`. Until the user opens or closes one, only
 * the group of the selected brush is open; several groups may be open at once.
 */
export function usePaletteGroups<T, G extends string>({ mode, groups, selectedGroup }: Args<T, G>) {
    const store = paletteGroupsStore(mode);

    const stored = useStorageValue(store, null);

    const open = stored ?? (selectedGroup ? [selectedGroup] : []);

    const sections: ItemSection<T, G>[] = groups.map(({ id, items }) => ({
        id,
        items: [...items],
        open: open.includes(id),
        onOpenChange: (next) => store.set(next ? [...open.filter((g) => g !== id), id] : open.filter((g) => g !== id)),
    }));

    const reveal = (id: G) => {
        if (!open.includes(id)) store.set([...open, id]);
    };

    return { sections, reveal };
}
