'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import { cellKey } from '@/lib/utils/battle/grid';
import type { GridPoint } from '@/types/battle-grid';

export interface MazeCellStroke {
    begin(cell: GridPoint): void;
    enter(cell: GridPoint): void;
    end(): void;
    pending: ReadonlyMap<string, GridPoint>;
}

type Commit = (cells: GridPoint[], onSettled: () => void) => void;

const EMPTY: ReadonlyMap<string, GridPoint> = new Map();

export function useMazeCellStroke(commit: Commit): MazeCellStroke {
    const stroke = useRef<Map<string, GridPoint> | null>(null);

    const busy = useRef(false);

    const queue = useRef<Map<string, GridPoint>>(new Map());

    const [preview, setPreview] = useState(EMPTY);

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
            // next tick: `latest` must see the maze updated by the settled op
            setTimeout(() => {
                if (busy.current || queue.current.size === 0) return;

                const next = queue.current;

                queue.current = new Map();
                setQueued(EMPTY);
                flush.current(next);
            }, 0);
        });
    });

    const handlers = useMemo(
        () => ({
            begin: (cell: GridPoint) => {
                stroke.current = new Map([[cellKey(cell), cell]]);
                setPreview(new Map(stroke.current));
            },
            enter: (cell: GridPoint) => {
                const s = stroke.current;

                if (!s || s.has(cellKey(cell))) return;

                s.set(cellKey(cell), cell);
                setPreview(new Map(s));
            },
            end: () => {
                const s = stroke.current;

                stroke.current = null;
                setPreview(EMPTY);

                if (!s || s.size === 0) return;

                if (!busy.current) return flush.current(s);

                for (const [k, c] of s) queue.current.set(k, c);

                setQueued(new Map(queue.current));
            },
        }),
        []
    );

    return useMemo(
        () => ({
            ...handlers,
            pending:
                sent.size + queued.size === 0
                    ? preview
                    : new Map([...sent, ...queued, ...preview]),
        }),
        [handlers, preview, sent, queued]
    );
}
