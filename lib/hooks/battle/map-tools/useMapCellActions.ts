'use client';

import { useEffect, useMemo, useRef } from 'react';

import type { CellStore } from '@/lib/hooks/battle/scene/map/cell-store';
import { cellKey } from '@/lib/utils/battle/grid';
import { type MapClick, type MapScene } from '@/lib/utils/battle/interaction';
import type { BattleMapActions, GridPoint } from '@/types/battle/grid';

interface MapCellActionsInput {
    scene: MapScene | null;
    handle(click: MapClick): void;
    anyPending: boolean;
    hoverCell: CellStore;
    tools: {
        modeToolActive: boolean;
        modeClick?: (p: GridPoint) => void;
        stroke(cells: GridPoint[]): void;
        returnToStart(): void;
    };
}

export function useMapCellActions({
    scene,
    handle,
    anyPending,
    hoverCell,
    tools,
}: MapCellActionsInput): BattleMapActions {
    const { modeToolActive, modeClick, stroke, returnToStart } = tools;

    const latest = useRef({
        scene,
        handle,
        anyPending,
        stroke,
        returnToStart,
        modeToolActive,
        modeClick,
    });

    useEffect(() => {
        latest.current = {
            scene,
            handle,
            anyPending,
            stroke,
            returnToStart,
            modeToolActive,
            modeClick,
        };
    });

    return useMemo<BattleMapActions>(
        () => ({
            onCellClick: (p) => {
                const l = latest.current;

                if (l.anyPending) return;

                if (l.modeToolActive) l.modeClick?.(p);
                else if (l.scene) l.handle(l.scene.cellClick(p));
            },
            onCellHover: (p) => {
                const l = latest.current.scene;

                hoverCell.set(
                    p &&
                        (l?.aiming ||
                            l?.view.marks?.get(cellKey(p)) === 'target' ||
                            l?.view.reach?.steps.has(cellKey(p)))
                        ? p
                        : null
                );
            },
            onStroke: (cells) => latest.current.stroke(cells),
            onReturn: () => latest.current.returnToStart(),
            onTokenClick: (id) => {
                const l = latest.current;

                if (l.scene) l.handle(l.scene.tokenClick(id));
            },
        }),
        [hoverCell]
    );
}
