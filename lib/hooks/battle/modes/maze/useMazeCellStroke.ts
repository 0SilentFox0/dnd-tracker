'use client';

import { useMemo, useRef, useState } from 'react';

import type { LookStroke } from '@/lib/hooks/battle/look';
import { cellKey } from '@/lib/utils/battle/grid';
import type { GridPoint } from '@/types/battle-grid';

export interface MazeCellStroke {
    begin(cell: GridPoint): void;
    enter(cell: GridPoint): void;
    end(): void;
    pending: ReadonlyMap<string, GridPoint>;
}

const EMPTY: ReadonlyMap<string, GridPoint> = new Map();

export function useMazeCellStroke({ commit, pending }: LookStroke): MazeCellStroke {
    const stroke = useRef<Map<string, GridPoint> | null>(null);

    const [preview, setPreview] = useState(EMPTY);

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

                if (s) commit([...s.values()]);
            },
        }),
        [commit]
    );

    return useMemo(
        () => ({
            ...handlers,
            pending:
                pending.size === 0
                    ? preview
                    : new Map([...pending, ...preview]),
        }),
        [handlers, preview, pending]
    );
}
