'use client';

import { useCallback, useState } from 'react';

/** The selected node, the request to bring one into view, and entities picked from the list. */
export function useGraphFocus() {
    const [selectedId, setSelectedId] = useState<string | null>(null);

    const [focus, setFocus] = useState<{ id: string; n: number } | null>(null);

    const [picked, setPicked] = useState<ReadonlySet<string>>(() => new Set());

    const focusNode = useCallback((id: string | null) => {
        setSelectedId(id);

        if (id) setFocus((f) => ({ id, n: (f?.n ?? 0) + 1 }));
    }, []);

    const pick = useCallback(
        (id: string) => {
            if (!id.startsWith('scene:'))
                setPicked((p) => (p.has(id) ? p : new Set(p).add(id)));

            focusNode(id);
        },
        [focusNode]
    );

    return { selectedId, focus, picked, select: setSelectedId, focusNode, pick };
}
