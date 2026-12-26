'use client';

import { useMemo, useState } from 'react';

import { UNGROUPED_KEY } from '@/lib/constants/content/ungrouped';
import { groupBy } from '@/lib/utils/common/collections';

export interface RailGroup<T> {
    name: string;
    items: T[];
}

export function useRailGroups<T>(
    items: T[],
    keyOf: (item: T) => string | null | undefined,
    order?: readonly string[]
) {
    const groups = useMemo<RailGroup<T>[]>(() => {
        const byKey = groupBy(items, (item) => keyOf(item) || UNGROUPED_KEY);

        const rank = (name: string) => {
            if (name === UNGROUPED_KEY) return Number.MAX_SAFE_INTEGER;

            const i = order?.indexOf(name) ?? -1;

            return i < 0 ? (order?.length ?? 0) : i;
        };

        return [...byKey.entries()]
            .map(([name, list]) => ({ name, items: list }))
            .sort(
                (a, b) =>
                    rank(a.name) - rank(b.name) || a.name.localeCompare(b.name)
            );
    }, [items, keyOf, order]);

    const [picked, setPicked] = useState<string | null>(null);

    const selected = groups.some((g) => g.name === picked) ? picked : null;

    if (picked !== null && selected === null) setPicked(null);

    const visible = selected
        ? (groups.find((g) => g.name === selected)?.items ?? [])
        : items;

    return { groups, visible, rail: { selected, select: setPicked } };
}
