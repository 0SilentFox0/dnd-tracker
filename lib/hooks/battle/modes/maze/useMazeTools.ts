'use client';

import { useCallback, useMemo } from 'react';
import { useTranslations } from 'next-intl';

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
} from '@/lib/hooks/battle/scene/useBattleScene';
import { useEscape, useNotify } from '@/lib/hooks/common';
import { cellKey, samePoint } from '@/lib/utils/battle/grid';
import { inShape, inStartZone } from '@/lib/utils/battle/modes/maze';
import {
    illusionGroups,
    illusionPairs,
} from '@/lib/utils/battle/modes/maze/illusion';
import { MAZE_TEXTS } from '@/lib/utils/battle/modes/maze/texts';
import type { MazeActionData } from '@/types/api';
import type {
    GridPoint,
    IllusionGroup,
    IllusionPair,
    MazeConfig,
} from '@/types/battle-grid';

export type { MazeEdgeStroke, MazeGenerateInput, MazeLookTools, MazeTool };

export interface MazeEditing {
    tool: MazeTool;
    stroke: MazeEdgeStroke;
    picked: GridPoint | null;
    cells: MazeLookTools['stroke'];
    brush: MazeLookTools['brush'];
}

export type MazeReshuffleMode = 'walls' | 'scatter' | 'tunnel';

export interface MazeToolsState {
    tool: MazeTool;
    dark: boolean;
    dynamicLight: boolean;
    canGenerate: boolean;
    awaitingExit: boolean;
    heroes: { id: string; name: string }[];
}

export interface MazeToolsActions {
    setTool(t: MazeTool): void;
    clickCell(p: GridPoint): void;
    generate(input: MazeGenerateInput): void;
    reshuffle(
        mode: MazeReshuffleMode,
        opts: { teleportPairs: number; fogPatches: number }
    ): void;
    toggleDark(): void;
    toggleDynamicLight(): void;
    scatterStarts(): void;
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

    const notify = useNotify();

    const t = useTranslations();

    const maze: MazeConfig | null = battle.map?.maze ?? null;

    const grid = useMemo(
        () => ({ cols: battle.map?.cols ?? 0, rows: battle.map?.rows ?? 0 }),
        [battle.map?.cols, battle.map?.rows]
    );

    const enabled = viewer.isDM && !!maze;

    const { mutate } = actions.maze;

    const { mutate: addParticipant } = actions.addParticipant;

    const { mutate: setAmbientLight } = actions.mapLight;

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

    const look = useMazeLook({
        maze,
        grid,
        toolState: useMemo(() => ({ state, patch }), [state, patch]),
        send,
    });

    const clickCell = useCallback(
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

    const generate = useCallback(
        ({ exit, ...rest }: MazeGenerateInput) => {
            if (exit === 'pick')
                patch({
                    ...IDLE_MAZE_TOOL,
                    tool: 'exit',
                    pendingGenerate: rest,
                });
            else send({ op: 'generate', ...rest, exit: null });
        },
        [patch, send]
    );

    const reshuffle = useCallback<MazeToolsActions['reshuffle']>(
        (mode, opts) => send({ op: 'reshuffle', mode, ...opts }),
        [send]
    );

    const dark = !!maze?.dark;

    const toggleDark = useCallback(
        () => send({ op: 'dark', on: !dark }),
        [send, dark]
    );

    const dynamicLight = battle.map?.ambientLight === 'darkness';

    const toggleDynamicLight = useCallback(
        () => setAmbientLight({ ambientLight: dynamicLight ? null : 'darkness' }),
        [setAmbientLight, dynamicLight]
    );

    const scatterStarts = useCallback(
        () => send({ op: 'scatterStarts' }),
        [send]
    );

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
        () => ({
            setTool,
            clickCell,
            generate,
            reshuffle,
            toggleDark,
            toggleDynamicLight,
            scatterStarts,
        }),
        [
            setTool,
            clickCell,
            generate,
            reshuffle,
            toggleDark,
            toggleDynamicLight,
            scatterStarts,
        ]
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
