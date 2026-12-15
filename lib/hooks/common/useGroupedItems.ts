'use client';

import { useState } from 'react';

interface GroupedItemsArgs<T, G extends string> {
    items: readonly T[];
    order: readonly G[];
    groupOf: (item: T) => G | null;
    isSelected: (item: T) => boolean;
    searching: boolean;
}

export interface ItemSection<T, G extends string> {
    id: G;
    items: T[];
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export function useGroupedItems<T, G extends string>({
    items,
    order,
    groupOf,
    isSelected,
    searching,
}: GroupedItemsArgs<T, G>): ItemSection<T, G>[] {
    const [overrides, setOverrides] = useState<Partial<Record<G, boolean>>>({});

    const buckets = order
        .map((id) => ({ id, items: items.filter((item) => groupOf(item) === id) }))
        .filter((bucket) => bucket.items.length > 0);

    const selectedGroup =
        buckets.find((bucket) => bucket.items.some(isSelected))?.id ?? buckets[0]?.id;

    return buckets.map(({ id, items: groupItems }) => ({
        id,
        items: groupItems,
        open: searching || (overrides[id] ?? id === selectedGroup),
        onOpenChange: (open) => setOverrides((prev) => ({ ...prev, [id]: open })),
    }));
}
