'use client';

import { type KeyboardEvent, useCallback, useState } from 'react';

import { normalizeRect, useStartZoneDraw } from './useStartZoneDraw';

import type { ParticipantSide } from '@/lib/constants/battle';
import { START_ZONES_MAX } from '@/lib/constants/battle/map-limits';
import { clamp } from '@/lib/utils/common/clamp';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';

type Zones = NonNullable<BattleMapConfig['startZones']>;

export type ZoneMode = 'off' | ParticipantSide;

export type ZoneKeyEvent =
    | { type: 'cursor' | 'anchor'; x: number; y: number }
    | { type: 'added'; w: number; h: number }
    | { type: 'full' | 'cancelled' };

const ARROWS: Record<string, GridPoint> = {
    ArrowLeft: { x: -1, y: 0 },
    ArrowRight: { x: 1, y: 0 },
    ArrowUp: { x: 0, y: -1 },
    ArrowDown: { x: 0, y: 1 },
};

const EMPTY: Zones = { ally: [], enemy: [] };

export function usePlacementZones({
    map,
    setZones,
}: {
    map: Pick<BattleMapConfig, 'cols' | 'rows' | 'startZones'>;
    setZones: (zones: BattleMapConfig['startZones']) => void;
}) {
    const [mode, setMode] = useState<ZoneMode>('off');

    const [rejected, setRejected] = useState(false);

    const zones = map.startZones ?? EMPTY;

    const { cols, rows } = map;

    const write = useCallback(
        (next: Zones) =>
            setZones(
                next.ally.length === 0 && next.enemy.length === 0
                    ? undefined
                    : next
            ),
        [setZones]
    );

    const { fromCells } = useStartZoneDraw({
        side: mode === 'off' ? 'ally' : mode,
        zones,
        setZones: write,
        bounds: { cols, rows },
    });

    const [cursor, setCursor] = useState<GridPoint | null>(null);

    const [anchor, setAnchor] = useState<GridPoint | null>(null);

    const [event, setEvent] = useState<ZoneKeyEvent | null>(null);

    const paint = useCallback(
        (cells: GridPoint[]) => {
            if (mode === 'off') return true;

            const ok = fromCells(cells);

            setRejected(!ok);

            return ok;
        },
        [mode, fromCells]
    );

    const remove = useCallback(
        (side: ParticipantSide, index: number) => {
            setRejected(false);
            write({
                ...zones,
                [side]: zones[side].filter((_, i) => i !== index),
            });
        },
        [zones, write]
    );

    const clear = useCallback(() => {
        setRejected(false);
        write(EMPTY);
    }, [write]);

    const choose = useCallback((next: ZoneMode) => {
        setRejected(false);
        setAnchor(null);
        setEvent(null);
        setMode(next);
    }, []);

    const full =
        rejected && mode !== 'off' && zones[mode].length >= START_ZONES_MAX;

    const exit = useCallback(() => {
        choose('off');
    }, [choose]);

    const onKeyDown = useCallback(
        (e: KeyboardEvent) => {
            if (e.target !== e.currentTarget) return;

            const step = ARROWS[e.key];

            if (step) {
                e.preventDefault();

                const next = cursor
                    ? {
                          x: clamp(cursor.x + step.x, 0, cols - 1),
                          y: clamp(cursor.y + step.y, 0, rows - 1),
                      }
                    : { x: 0, y: 0 };

                setCursor(next);
                setEvent({ type: 'cursor', ...next });

                return;
            }

            if (e.key === 'Escape') {
                if (!anchor) {
                    exit();

                    return;
                }

                setAnchor(null);
                setEvent({ type: 'cancelled' });

                return;
            }

            if (e.key !== 'Enter') return;

            e.preventDefault();

            const at = cursor ?? { x: 0, y: 0 };

            setCursor(at);

            if (!anchor) {
                setAnchor(at);
                setEvent({ type: 'anchor', ...at });

                return;
            }

            setAnchor(null);

            if (!paint([anchor, at])) {
                setEvent({ type: 'full' });

                return;
            }

            const { w, h } = normalizeRect(anchor, at, { cols, rows });

            setEvent({ type: 'added', w, h });
        },
        [cursor, anchor, cols, rows, paint, exit]
    );

    return {
        mode,
        setMode: choose,
        full,
        zones,
        paint,
        remove,
        clear,
        exit,
        keyboard: { cursor, anchor, event, onKeyDown },
    };
}
