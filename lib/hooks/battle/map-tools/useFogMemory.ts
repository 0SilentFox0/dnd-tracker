'use client';

import { useEffect, useMemo, useState } from 'react';

import {
    createKeyedStorage,
    createStorageValue,
    useStorageValue,
} from '@/lib/hooks/common';
import {
    decodeFogMemory,
    encodeFogMemory,
} from '@/lib/utils/battle/fog/memory';
import { normalizeRevealedRuns } from '@/lib/utils/battle/fog/revealed-runs';
import { cellKey } from '@/lib/utils/battle/grid/geometry';

const keyOf = (battleId: string, viewerId: string) =>
    `dnd-tracker:fog:v1:${battleId}:${viewerId}`;

const storeOf = createKeyedStorage((key) =>
    createStorageValue<string | null>(key, null, {
        parse: (raw) => raw,
        serialize: (raw) => raw,
    })
);

export function useFogMemory({
    battleId,
    viewerId,
    size,
    visible,
    enabled = true,
}: {
    battleId: string;
    viewerId: string;
    size: { cols: number; rows: number };
    visible: ReadonlySet<string>;
    enabled?: boolean;
}) {
    const { cols, rows } = size;

    const [remember, setRemember] = useState(true);

    const store = storeOf(keyOf(battleId, viewerId));

    const rawMemory = useStorageValue(store, null);

    const storedRuns = useMemo(
        () => decodeFogMemory(rawMemory, { cols, rows }),
        [rawMemory, cols, rows]
    );

    const visibleRuns = useMemo(
        () =>
            normalizeRevealedRuns(
                [...visible].map((cell) => {
                    const [x, y] = cell.split(':').map(Number);

                    return [y, x, x + 1] as const;
                }),
                { cols, rows }
            ),
        [visible, cols, rows]
    );

    const exploredRuns = useMemo(
        () =>
            remember
                ? normalizeRevealedRuns([...storedRuns, ...visibleRuns], {
                      cols,
                      rows,
                  })
                : [],
        [remember, storedRuns, visibleRuns, cols, rows]
    );

    useEffect(() => {
        if (!enabled) return;

        store.set(
            remember ? encodeFogMemory(exploredRuns, { cols, rows }) : null
        );
    }, [enabled, remember, store, exploredRuns, cols, rows]);

    const explored = useMemo(() => {
        const cells = new Set<string>();

        for (const [y, start, end] of exploredRuns)
            for (let x = start; x < end; x++) cells.add(cellKey({ x, y }));

        return cells;
    }, [exploredRuns]);

    return { explored, remember, setRemember };
}
