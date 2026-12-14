'use client';

import {
    type KeyboardEvent,
    type PointerEvent,
    useCallback,
    useRef,
    useState,
} from 'react';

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

const same = (a: GridPoint | null | undefined, b: GridPoint | null | undefined) =>
    !!a && !!b && a.x === b.x && a.y === b.y;

export function usePlacementInput({
    placement,
    map,
}: {
    placement: Placement;
    map: Pick<BattleMapConfig, 'cols' | 'rows'>;
}) {
    const { selected, select, place, move, positions, slots } = placement;

    const [cursor, setCursor] = useState<GridPoint | null>(null);

    const [acted, setActed] = useState<{ key: string; cell: GridPoint } | null>(
        null
    );

    const hovered = useRef<GridPoint | null>(null);

    const dragging = useRef<string | null>(null);

    const dragged = useRef(false);

    const hover = useCallback((p: GridPoint | null) => {
        hovered.current = p;

        if (p) setCursor(p);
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
            if (dragged.current) {
                dragged.current = false;

                return;
            }

            select(selected === key ? null : key);
        },
        [selected, select]
    );

    const onKeyDown = useCallback(
        (e: KeyboardEvent) => {
            const step = ARROWS[e.key];

            if (step) {
                e.preventDefault();

                const from = cursor ?? { x: 0, y: 0 };

                setCursor({
                    x: clamp(from.x + step.x, 0, map.cols - 1),
                    y: clamp(from.y + step.y, 0, map.rows - 1),
                });

                return;
            }

            if (e.key === 'Escape') {
                select(null);

                return;
            }

            if (e.key !== 'Enter') return;

            e.preventDefault();

            const at = cursor ?? { x: 0, y: 0 };

            if (selected) {
                placeAt(at);

                return;
            }

            const under = slots.find((s) => same(positions[s.key], at));

            if (under) select(under.key);
        },
        [cursor, map.cols, map.rows, selected, select, placeAt, slots, positions]
    );

    const onPointerDown = useCallback((e: PointerEvent) => {
        dragged.current = false;

        const id = (e.target as Element)
            .closest?.('[data-fx-participant]')
            ?.getAttribute('data-fx-participant');

        dragging.current = id ?? null;
    }, []);

    const onPointerUp = useCallback(() => {
        const key = dragging.current;

        dragging.current = null;

        const to = hovered.current;

        if (!key || !to || same(positions[key], to)) return;

        dragged.current = true;
        move(key, to);
        setActed({ key, cell: to });
    }, [positions, move]);

    const placedAt = acted && same(positions[acted.key], acted.cell) ? acted : null;

    return {
        cursor,
        placedAt,
        map: { hover, placeAt, tokenClick },
        wrapper: { onKeyDown, onPointerDown, onPointerUp },
    };
}
