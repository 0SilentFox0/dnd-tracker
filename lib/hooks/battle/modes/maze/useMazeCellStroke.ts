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

    const [preview, setPreview] = useState(EMPTY);

    const [sent, setSent] = useState(EMPTY);

    const latest = useRef(commit);

    useEffect(() => {
        latest.current = commit;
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

                setSent(s);
                latest.current([...s.values()], () => setSent(EMPTY));
            },
        }),
        []
    );

    return useMemo(
        () => ({
            ...handlers,
            pending:
                sent.size === 0 ? preview : new Map([...sent, ...preview]),
        }),
        [handlers, preview, sent]
    );
}
