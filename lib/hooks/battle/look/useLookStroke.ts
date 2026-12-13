'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { LookStroke } from './types';

import { cellKey } from '@/lib/utils/battle/grid';
import type { GridPoint } from '@/types/battle-grid';

type Commit = (cells: GridPoint[], onSettled: () => void) => void;

const EMPTY: ReadonlyMap<string, GridPoint> = new Map();

const toMap = (cells: GridPoint[]) =>
    new Map(cells.map((c) => [cellKey(c), c] as const));

export function useLookStroke(commit: Commit): LookStroke {
    const busy = useRef(false);

    const queue = useRef<Map<string, GridPoint>>(new Map());

    const [sent, setSent] = useState(EMPTY);

    const [queued, setQueued] = useState(EMPTY);

    const latest = useRef(commit);

    useEffect(() => {
        latest.current = commit;
    });

    const flush = useRef((cells: Map<string, GridPoint>) => {
        busy.current = true;
        setSent(cells);
        latest.current([...cells.values()], () => {
            busy.current = false;
            setSent(EMPTY);
            // next tick: `latest` must see the look updated by the settled op
            setTimeout(() => {
                if (busy.current || queue.current.size === 0) return;

                const next = queue.current;

                queue.current = new Map();
                setQueued(EMPTY);
                flush.current(next);
            }, 0);
        });
    });

    const submit = useCallback((cells: GridPoint[]) => {
        if (cells.length === 0) return;

        const batch = toMap(cells);

        if (!busy.current) return flush.current(batch);

        for (const [k, c] of batch) queue.current.set(k, c);

        setQueued(new Map(queue.current));
    }, []);

    return useMemo(
        () => ({
            commit: submit,
            pending:
                sent.size + queued.size === 0
                    ? EMPTY
                    : new Map([...sent, ...queued]),
        }),
        [submit, sent, queued]
    );
}
