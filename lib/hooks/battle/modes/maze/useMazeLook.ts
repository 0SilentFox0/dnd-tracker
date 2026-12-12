'use client';

import { useMemo } from 'react';

import { useMazeCellStroke } from './useMazeCellStroke';
import { IDLE_MAZE_TOOL, type MazeToolState } from './useMazeToolState';

import {
    type LookController,
    type LookLightParams,
    type LookLightPresetId,
    type LookTools,
    type LookToolState,
    useLook,
} from '@/lib/hooks/battle/look';
import { lookOf } from '@/lib/utils/battle/modes/maze';
import type { MazeActionData } from '@/types/api';
import type { MapLight, MazeConfig } from '@/types/battle-grid';

export type MazeLightPresetId = LookLightPresetId;

export type MazeLightParams = LookLightParams;

export interface MazeLookTools extends Omit<LookTools, 'stroke'> {
    stroke: ReturnType<typeof useMazeCellStroke>;
}

type Send = (data: MazeActionData, onSettled?: () => void) => void;

const NO_LIGHTS: readonly MapLight[] = [];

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
        const current = lookOf(maze ?? {});

        return {
            look,
            lights: look?.lights ?? NO_LIGHTS,
            pending: false,
            setLook: (next, onSettled) =>
                send({ op: 'look', look: next }, onSettled),
            setLights: (lights, onSettled) =>
                send({ op: 'look', look: { ...current, lights } }, onSettled),
        };
    }, [maze, look, send]);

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
