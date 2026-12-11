'use client';

import { createContext, useContext, useMemo, useState } from 'react';

import type { AddParticipantData } from '@/types/battle-actions';
import type {
    GridPoint,
    MazeDifficulty,
    MazeLight,
    MazeShape,
} from '@/types/battle-grid';

export type MazeTool =
    | 'none'
    | 'walls'
    | 'exit'
    | 'teleport'
    | 'fog'
    | 'zone'
    | 'light'
    | 'placeUnit';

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
    pendingZoneFloor: number | null;
    zoneFrom: GridPoint | null;
    pendingLight: Omit<MazeLight, 'x' | 'y'> | null;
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
    pendingZoneFloor: null,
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
