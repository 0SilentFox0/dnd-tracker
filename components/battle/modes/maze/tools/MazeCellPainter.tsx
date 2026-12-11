'use client';

import { memo, type PointerEvent, useEffect, useMemo } from 'react';

import type { MazeCellStroke } from '@/lib/hooks/battle/modes/maze';
import { UNIT } from '@/lib/utils/battle/grid';
import type { BattleMapConfig } from '@/types/battle-grid';

const cellOf = (e: PointerEvent) => {
    const raw = (e.target as Element).getAttribute('data-maze-cell');

    if (!raw) return null;

    const [x, y] = raw.split(':').map(Number);

    return { x, y };
};

interface HitsProps {
    cols: number;
    rows: number;
    begin: MazeCellStroke['begin'];
    enter: MazeCellStroke['enter'];
}

// up to 1,600 zones at 40x40: rendered only on map resize, handlers delegated to the group
const CellHits = memo(function CellHits({ cols, rows, begin, enter }: HitsProps) {
    const cells = useMemo(
        () =>
            Array.from({ length: cols * rows }, (_, i) => ({
                x: i % cols,
                y: Math.floor(i / cols),
            })),
        [cols, rows]
    );

    const onPointerDown = (e: PointerEvent) => {
        const cell = cellOf(e);

        if (e.button !== 0 || !cell) return;

        // otherwise touch captures the pointer and neighbouring cells get no pointerover
        (e.target as Element).releasePointerCapture?.(e.pointerId);
        begin(cell);
    };

    const onPointerOver = (e: PointerEvent) => {
        const cell = cellOf(e);

        if (cell) enter(cell);
    };

    return (
        <g onPointerDown={onPointerDown} onPointerOver={onPointerOver}>
            {cells.map(({ x, y }) => (
                <rect
                    key={`${x}:${y}`}
                    data-maze-cell={`${x}:${y}`}
                    x={x * UNIT}
                    y={y * UNIT}
                    width={UNIT}
                    height={UNIT}
                    className="maze-cell-hit"
                />
            ))}
        </g>
    );
});

export const MazeCellPainter = memo(function MazeCellPainter({
    map,
    stroke,
}: {
    map: Pick<BattleMapConfig, 'cols' | 'rows'>;
    stroke: MazeCellStroke;
}) {
    const { begin, enter, end, pending } = stroke;

    useEffect(() => {
        window.addEventListener('pointerup', end);
        window.addEventListener('pointercancel', end);

        return () => {
            window.removeEventListener('pointerup', end);
            window.removeEventListener('pointercancel', end);
        };
    }, [end]);

    return (
        <g data-maze-editor="paint">
            <CellHits
                cols={map.cols}
                rows={map.rows}
                begin={begin}
                enter={enter}
            />
            {pending.size > 0 && (
                <g pointerEvents="none">
                    {[...pending.values()].map(({ x, y }) => (
                        <rect
                            key={`${x}:${y}`}
                            data-maze-pending={`${x}:${y}`}
                            x={x * UNIT}
                            y={y * UNIT}
                            width={UNIT}
                            height={UNIT}
                            className="maze-edge-pending"
                        />
                    ))}
                </g>
            )}
        </g>
    );
});
