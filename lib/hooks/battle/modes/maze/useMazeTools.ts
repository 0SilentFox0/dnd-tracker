'use client';

import { useCallback, useMemo } from 'react';

import { useMazeCellClick } from './useMazeCellClick';
import {
    type MazeCommands,
    type MazeReshuffleMode,
    useMazeCommands,
} from './useMazeCommands';
import { type MazeEdgeStroke, useMazeEdgeStroke } from './useMazeEdgeStroke';
import { type MazeLookTools, useMazeLook } from './useMazeLook';
import {
    IDLE_MAZE_TOOL,
    type MazeGenerateInput,
    type MazeTool,
    useMazeToolState,
} from './useMazeToolState';
import { type MazeAsHero, useMazeView } from './useMazeView';

import { ParticipantSide, ParticipantSourceType } from '@/lib/constants/battle';
import {
    useBattleSceneActions,
    useBattleSceneData,
} from '@/lib/hooks/battle/scene/context/useBattleScene';
import { useEscape } from '@/lib/hooks/common';
import {
    illusionGroups,
    illusionPairs,
} from '@/lib/utils/battle/modes/maze/visibility/illusion';
import type { MazeActionData } from '@/types/api';
import type {
    GridPoint,
    IllusionGroup,
    IllusionPair,
    MazeConfig,
} from '@/types/battle/grid';

export type {
    MazeEdgeStroke,
    MazeGenerateInput,
    MazeLookTools,
    MazeReshuffleMode,
    MazeTool,
};

export interface MazeEditing {
    tool: MazeTool;
    stroke: MazeEdgeStroke;
    picked: GridPoint | null;
    cells: MazeLookTools['stroke'];
    brush: MazeLookTools['brush'];
}

export interface MazeToolsState {
    tool: MazeTool;
    dark: boolean;
    dynamicLight: boolean;
    canGenerate: boolean;
    awaitingExit: boolean;
    heroes: { id: string; name: string }[];
}

export interface MazeToolsActions extends MazeCommands {
    setTool(t: MazeTool): void;
    clickCell(p: GridPoint): void;
}

export interface MazeTools {
    state: MazeToolsState;
    actions: MazeToolsActions;
    editing: MazeEditing | null;
    asHero: MazeAsHero;
    illusion: MazeIllusion;
    look: MazeLookTools;
}

export interface MazeIllusion {
    pairs: IllusionPair[];
    groups: IllusionGroup[];
    set(groups: IllusionGroup[]): void;
    clear(): void;
}

export function useMazeTools(): MazeTools | null {
    const { battle, viewer } = useBattleSceneData();

    const { actions } = useBattleSceneActions();

    const { asHero } = useMazeView();

    const { state, patch } = useMazeToolState();

    const maze: MazeConfig | null = battle.map?.maze ?? null;

    const grid = useMemo(
        () => ({ cols: battle.map?.cols ?? 0, rows: battle.map?.rows ?? 0 }),
        [battle.map?.cols, battle.map?.rows]
    );

    const enabled = viewer.isDM && !!maze;

    const { mutate } = actions.maze;

    const send = useCallback(
        (data: MazeActionData, onSettled?: () => void) =>
            mutate(data, onSettled && { onSettled }),
        [mutate]
    );

    const { paint, pendingLight } = state;

    const setTool = useCallback(
        (tool: MazeTool) =>
            patch({ ...IDLE_MAZE_TOOL, paint, pendingLight, tool }),
        [patch, paint, pendingLight]
    );

    const stroke = useMazeEdgeStroke(maze, send);

    const toolState = useMemo(() => ({ state, patch }), [state, patch]);

    const look = useMazeLook({ maze, grid, toolState, send });

    const clickCell = useMazeCellClick({
        maze,
        grid,
        toolState,
        setTool,
        send,
        look,
    });

    const dark = !!maze?.dark;

    const dynamicLight = battle.map?.ambientLight === 'darkness';

    const commands = useMazeCommands({ dark, dynamicLight, patch, send });

    const pairs = useMemo(() => illusionPairs(maze), [maze]);

    const groups = useMemo(() => illusionGroups(maze), [maze]);

    const illusion = useMemo<MazeIllusion>(
        () => ({
            pairs,
            groups,
            set: (next) => send({ op: 'illusion', groups: next }),
            clear: () => send({ op: 'illusion', groups: [] }),
        }),
        [groups, pairs, send]
    );

    const tool = enabled ? state.tool : 'none';

    useEscape(tool !== 'none', () => setTool('none'), {
        target: 'window',
        observe: true,
    });

    const order = battle.initiativeOrder;

    const heroes = useMemo(
        () =>
            (order ?? [])
                .filter(
                    (p) =>
                        p.basicInfo.side === ParticipantSide.ALLY &&
                        p.basicInfo.sourceType ===
                            ParticipantSourceType.CHARACTER
                )
                .map((p) => ({ id: p.basicInfo.id, name: p.basicInfo.name })),
        [order]
    );

    const editing = useMemo(
        () =>
            tool === 'none'
                ? null
                : {
                      tool,
                      stroke,
                      picked: state.teleportFrom ?? look.zoneFrom,
                      cells: look.stroke,
                      brush: look.brush,
                  },
        [tool, stroke, state.teleportFrom, look.zoneFrom, look.stroke, look.brush]
    );

    const canGenerate = !maze?.moved;

    const awaitingExit = state.pendingGenerate !== null;

    const toolsState = useMemo(
        () => ({
            tool,
            dark,
            dynamicLight,
            canGenerate,
            awaitingExit,
            heroes,
        }),
        [tool, dark, dynamicLight, canGenerate, awaitingExit, heroes]
    );

    const toolsActions = useMemo(
        () => ({ setTool, clickCell, ...commands }),
        [setTool, clickCell, commands]
    );

    const tools = useMemo(
        () => ({
            state: toolsState,
            actions: toolsActions,
            editing,
            asHero,
            illusion,
            look,
        }),
        [toolsState, toolsActions, editing, asHero, illusion, look]
    );

    return enabled ? tools : null;
}
