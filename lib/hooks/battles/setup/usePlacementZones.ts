'use client';

import { useCallback, useState } from 'react';

import { useStartZoneDraw } from './useStartZoneDraw';

import type { ParticipantSide } from '@/lib/constants/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle-grid';

type Zones = NonNullable<BattleMapConfig['startZones']>;

export type ZoneMode = 'off' | ParticipantSide;

const EMPTY: Zones = { ally: [], enemy: [] };

export function usePlacementZones({
    map,
    setZones,
}: {
    map: Pick<BattleMapConfig, 'cols' | 'rows' | 'startZones'>;
    setZones: (zones: BattleMapConfig['startZones']) => void;
}) {
    const [mode, setMode] = useState<ZoneMode>('off');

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

    const draw = useStartZoneDraw({
        side: mode === 'off' ? 'ally' : mode,
        zones,
        setZones: write,
        bounds: { cols, rows },
    });

    const { fromCells, cancel } = draw;

    const paint = useCallback(
        (cells: GridPoint[]) => {
            if (mode !== 'off') fromCells(cells);
        },
        [mode, fromCells]
    );

    const remove = useCallback(
        (side: ParticipantSide, index: number) =>
            write({
                ...zones,
                [side]: zones[side].filter((_, i) => i !== index),
            }),
        [zones, write]
    );

    const clear = useCallback(() => write(EMPTY), [write]);

    const exit = useCallback(() => {
        cancel();
        setMode('off');
    }, [cancel]);

    return { mode, setMode, zones, paint, remove, clear, exit, draw };
}
