'use client';

import { useState } from 'react';

import { COLLAPSE_ABOVE } from '@/lib/constants/list-collapse';

interface GroupOpenArgs {
    keys: string[];
    total: number;
    searching: boolean;
    selected: string | null;
}

export function useGroupOpen({ keys, total, searching, selected }: GroupOpenArgs) {
    const [local, setLocal] = useState<string[] | null>(null);

    const collapsible = total > COLLAPSE_ABOVE && !searching;

    const open = local ?? keys.slice(0, 1);

    const isOpen = (key: string) =>
        !collapsible || selected === key || open.includes(key);

    const toggleOf = (key: string) =>
        collapsible && selected !== key
            ? () =>
                  setLocal(
                      open.includes(key)
                          ? open.filter((k) => k !== key)
                          : [...open, key]
                  )
            : undefined;

    return { isOpen, toggleOf };
}
