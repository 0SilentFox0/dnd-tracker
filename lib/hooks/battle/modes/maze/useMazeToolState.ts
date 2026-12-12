'use client';

import { createContext, useContext, useMemo, useState } from 'react';

import type { LookBrush } from '@/lib/hooks/battle/look';
import { DEFAULT_MAP_LOOK } from '@/lib/utils/battle/look/default-look';
import type { AddParticipantData } from '@/types/battle-actions';
import type {
    GridPoint,
    MapLight,
    MazeDifficulty,
    MazeShape,
} from '@/types/battle-grid';

export type MazeTool =
    | 'none'
    | 'walls'
    | 'exit'
    | 'teleport'
    | 'fog'
    | 'paint'
    | 'light'
    | 'placeUnit';

export type MazeBrush = LookBrush;

export interface MazePaintState {
    brush: MazeBrush;
    floor: number;
}

export interface MazeGenerateInput {
    difficulty: MazeDifficulty;
    teleportPairs: number;
    fogPatches: number;
    exit: 'random' | 'pick';
    shape?: MazeShape;
    size?: number;
}

export interface MazeToolStateValue {
    tool: MazeTool;
    pendingUnit: AddParticipantData | null;
    pendingGenerate: Omit<MazeGenerateInput, 'exit'> | null;
    teleportFrom: GridPoint | null;
    paint: MazePaintState;
    zoneFrom: GridPoint | null;
    pendingLight: Omit<MapLight, 'x' | 'y'> | null;
}

export interface MazeToolState {
    state: MazeToolStateValue;
    patch(next: Partial<MazeToolStateValue>): void;
}

export const IDLE_MAZE_TOOL: MazeToolStateValue = {
    tool: 'none',
    pendingUnit: null,
    pendingGenerate: null,
    teleportFrom: null,
    paint: { brush: 'cell', floor: DEFAULT_MAP_LOOK.floor },
    zoneFrom: null,
    pendingLight: null,
};

export const MazeToolStateContext = createContext<MazeToolState | null>(null);

const NO_TOOL_STATE: MazeToolState = { state: IDLE_MAZE_TOOL, patch: () => {} };

export function useMazeToolStateValue(): MazeToolState {
    const [state, setState] = useState(IDLE_MAZE_TOOL);

    return useMemo(
        () => ({
            state,
            patch: (next) => setState((s) => ({ ...s, ...next })),
        }),
        [state]
    );
}

export function useMazeToolState(): MazeToolState {
    return useContext(MazeToolStateContext) ?? NO_TOOL_STATE;
}
