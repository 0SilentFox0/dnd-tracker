'use client';

import { useCallback, useState } from 'react';

/** Walks the search matches; a new first match is focused at once. */
export function useGraphMatches(
    matches: string[],
    selectedId: string | null,
    focusNode: (id: string | null) => void
) {
    const [index, setIndex] = useState(0);

    const [autoFor, setAutoFor] = useState<string | null>(null);

    const first = matches[0] ?? null;

    if (first !== autoFor) {
        setAutoFor(first);
        setIndex(0);

        if (first) focusNode(first);
    }

    const next = useCallback(() => {
        if (matches.length === 0) return;

        const current = index % matches.length;

        const to =
            matches[current] === selectedId
                ? (current + 1) % matches.length
                : current;

        setIndex(to);
        focusNode(matches[to] ?? null);
    }, [matches, index, selectedId, focusNode]);

    const restart = useCallback(() => setIndex(0), []);

    return { index, next, restart };
}
