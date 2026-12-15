'use client';

import { type KeyboardEvent, useCallback, useState } from 'react';

import type { useBattlePlacement } from './useBattlePlacement';

import { clamp } from '@/lib/utils/common/clamp';
import type { BattleMapConfig, GridPoint } from '@/types/battle-grid';

type Placement = ReturnType<typeof useBattlePlacement>;

const ARROWS: Record<string, GridPoint> = {
    ArrowLeft: { x: -1, y: 0 },
    ArrowRight: { x: 1, y: 0 },
    ArrowUp: { x: 0, y: -1 },
    ArrowDown: { x: 0, y: 1 },
};

const EDITABLE = 'input, textarea, select, [contenteditable], [role="slider"]';

const same = (a: GridPoint | null | undefined, b: GridPoint | null | undefined) =>
    !!a && !!b && a.x === b.x && a.y === b.y;

export function usePlacementInput({
    placement,
    map,
}: {
    placement: Placement;
    map: Pick<BattleMapConfig, 'cols' | 'rows'>;
}) {
    const { selected, select, place, positions, slots } = placement;

    const [cursor, setCursor] = useState<GridPoint | null>(null);

    const [acted, setActed] = useState<{ key: string; cell: GridPoint } | null>(
        null
    );

    const [keyboard, setKeyboard] = useState(false);

    const hover = useCallback((p: GridPoint | null) => {
        if (!p) return;

        setCursor(p);
        setKeyboard(false);
    }, []);

    const placeAt = useCallback(
        (p: GridPoint) => {
            if (!selected) return;

            place(p);
            setActed({ key: selected, cell: p });
        },
        [selected, place]
    );

    const tokenClick = useCallback(
        (key: string) => {
            select(selected === key ? null : key);
        },
        [selected, select]
    );

    const onKeyDown = useCallback(
        (e: KeyboardEvent) => {
            const onWrapper = e.target === e.currentTarget;

            if (!onWrapper && (e.target as Element).closest?.(EDITABLE)) return;

            const step = ARROWS[e.key];

            if (step) {
                e.preventDefault();

                const from = cursor ?? { x: 0, y: 0 };

                setCursor(
                    keyboard
                        ? {
                              x: clamp(from.x + step.x, 0, map.cols - 1),
                              y: clamp(from.y + step.y, 0, map.rows - 1),
                          }
                        : from
                );
                setKeyboard(true);

                return;
            }

            if (e.key === 'Escape') {
                select(null);

                return;
            }

            if (e.key !== 'Enter' || !onWrapper) return;

            e.preventDefault();

            const at = cursor ?? { x: 0, y: 0 };

            if (selected) {
                placeAt(at);

                return;
            }

            const under = slots.find((s) => same(positions[s.key], at));

            if (under) select(under.key);
        },
        [cursor, keyboard, map.cols, map.rows, selected, select, placeAt, slots, positions]
    );

    const placedAt = acted && same(positions[acted.key], acted.cell) ? acted : null;

    return {
        cursor,
        announceCell: keyboard ? cursor : null,
        placedAt,
        map: { hover, placeAt, tokenClick },
        wrapper: { onKeyDown },
    };
}
