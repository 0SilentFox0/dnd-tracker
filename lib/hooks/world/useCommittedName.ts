'use client';

import { useState } from 'react';

import { useKeptState } from '@/lib/hooks/world/interface/useKeptState';

/** `keepAs` keeps the typed text when the form moves into a grid slot */
export function useCommittedName(
    current: string,
    save: (name: string) => unknown,
    keepAs: string | null = null
) {
    const [name, setName] = useKeptState(keepAs, current);

    const [seen, setSeen] = useState(current);

    if (seen !== current) {
        setSeen(current);
        setName(current);
    }

    const commitName = () => {
        if (name === current) return;

        const next = name.trim();

        if (!next) setName(current);
        else if (next !== current) void save(next);
    };

    return { name, setName, commitName };
}
