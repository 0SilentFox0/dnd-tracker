'use client';

import { useMemo } from 'react';

import { useMazeCellStroke } from './useMazeCellStroke';
import { IDLE_MAZE_TOOL, type MazeToolState } from './useMazeToolState';

import {
    type LookController,
    type LookTools,
    type LookToolState,
    useLook,
} from '@/lib/hooks/battle/look';
import { NO_LIGHTS } from '@/lib/utils/battle/look/lights';
import { OVERLAY_LOOK } from '@/lib/utils/battle/look/map-look';
import type { MazeActionData } from '@/types/api';
import type { MazeConfig } from '@/types/battle-grid';

export interface MazeLookTools extends Omit<LookTools, 'stroke'> {
    stroke: ReturnType<typeof useMazeCellStroke>;
}

type Send = (data: MazeActionData, onSettled?: () => void) => void;

export function useMazeLook({
    maze,
    grid,
    toolState: { state, patch },
    send,
}: {
    maze: MazeConfig | null;
    grid: { cols: number; rows: number };
    toolState: MazeToolState;
    send: Send;
}): MazeLookTools {
    const look = maze?.look;

    const controller = useMemo<LookController>(() => {
        return {
            look,
            lights: look?.lights ?? NO_LIGHTS,
            setLook: (next, onSettled) =>
                send({ op: 'look', look: next }, onSettled),
            setLights: (lights, onSettled) =>
                send({ op: 'look', look: { ...(look ?? OVERLAY_LOOK), lights } }, onSettled),
        };
    }, [look, send]);

    const { paint, pendingLight, zoneFrom } = state;

    const toolState = useMemo<LookToolState>(
        () => ({
            state: { tool: state.tool, paint, zoneFrom, pendingLight },
            open: (next) =>
                patch({ ...IDLE_MAZE_TOOL, paint, pendingLight, ...next }),
            patch,
        }),
        [state.tool, paint, zoneFrom, pendingLight, patch]
    );

    const tools = useLook({ controller, grid, toolState });

    const stroke = useMazeCellStroke(tools.stroke);

    return useMemo(() => ({ ...tools, stroke }), [tools, stroke]);
}
