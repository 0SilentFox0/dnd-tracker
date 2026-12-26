'use client';

import { useCallback } from 'react';
import { useTranslations } from 'next-intl';

import type { MazeLookTools } from './useMazeLook';
import type { MazeTool, MazeToolState } from './useMazeToolState';

import { useBattleSceneActions } from '@/lib/hooks/battle/scene/context/useBattleScene';
import { useNotify } from '@/lib/hooks/common';
import { cellKey, samePoint } from '@/lib/utils/battle/grid';
import { inShape, inStartZone } from '@/lib/utils/battle/modes/maze';
import { MAZE_TEXTS } from '@/lib/utils/battle/modes/maze/texts';
import type { MazeActionData } from '@/types/api';
import type { GridPoint, MazeConfig } from '@/types/battle/grid';

interface Params {
    maze: MazeConfig | null;
    grid: { cols: number; rows: number };
    toolState: MazeToolState;
    setTool(tool: MazeTool): void;
    send(data: MazeActionData): void;
    look: Pick<MazeLookTools, 'clickZone' | 'clickLight'>;
}

/** What a click on a cell does with the active maze tool. */
export function useMazeCellClick({
    maze,
    grid,
    toolState: { state, patch },
    setTool,
    send,
    look,
}: Params) {
    const notify = useNotify();

    const t = useTranslations();

    const { actions } = useBattleSceneActions();

    const { mutate: addParticipant } = actions.addParticipant;

    return useCallback(
        (p: GridPoint) => {
            if (!maze) return;

            const handlers: Record<MazeTool, () => void> = {
                none: () => undefined,
                walls: () => undefined,
                exit: () => {
                    if (!inShape(grid, p) || inStartZone(maze, p)) {
                        void notify(
                            t(
                                inShape(grid, p)
                                    ? MAZE_TEXTS.exitInStart
                                    : MAZE_TEXTS.cellOutside
                            )
                        );

                        return;
                    }

                    if (state.pendingGenerate) {
                        send({
                            op: 'generate',
                            ...state.pendingGenerate,
                            exit: p,
                        });
                        setTool('none');

                        return;
                    }

                    send({ op: 'exit', cell: p });
                },
                teleport: () => {
                    const from = state.teleportFrom;

                    if (
                        maze.teleports.some((pair) =>
                            pair.some((c) => samePoint(c, p))
                        )
                    ) {
                        send({ op: 'teleport', pair: null, removeAt: p });
                        patch({ teleportFrom: null });
                    } else if (!from || samePoint(from, p)) {
                        patch({ teleportFrom: from ? null : p });
                    } else {
                        send({ op: 'teleport', pair: [from, p] });
                        patch({ teleportFrom: null });
                    }
                },
                fog: () => {
                    const key = cellKey(p);

                    send({
                        op: 'fog',
                        cells: [key],
                        on: !maze.fog.includes(key),
                    });
                },
                paint: () => look.clickZone(p),
                light: () => look.clickLight(p),
                placeUnit: () => {
                    if (state.pendingUnit)
                        addParticipant({ ...state.pendingUnit, position: p });

                    setTool('none');
                },
            };

            handlers[state.tool]();
        },
        [maze, grid, state, notify, t, send, setTool, patch, addParticipant, look]
    );
}
