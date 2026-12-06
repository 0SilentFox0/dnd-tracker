'use client';

import { useSyncedState } from '@/lib/hooks/common';

export function useCommittedName(
    current: string,
    save: (name: string) => unknown
) {
    const [name, setName] = useSyncedState(current);

    const commitName = () => {
        const next = name.trim();

        if (!next) setName(current);
        else if (next !== current) void save(next);
    };

    return { name, setName, commitName };
}
