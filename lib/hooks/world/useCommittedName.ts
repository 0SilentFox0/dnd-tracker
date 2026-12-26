'use client';

import { useRef, useState } from 'react';

import { useCommitOnUnmount } from '@/lib/hooks/world/interface/useCommitOnUnmount';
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

    const sent = useRef(current);

    const commitName = () => {
        if (name === current) return;

        const next = name.trim();

        if (!next) setName(current);
        else if (next !== current) {
            sent.current = next;
            void save(next);
        }
    };

    useCommitOnUnmount(() => {
        if (keepAs && name.trim() !== sent.current) commitName();
    });

    return { name, setName, commitName };
}
