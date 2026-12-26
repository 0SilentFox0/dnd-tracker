'use client';

import { useCallback, useMemo } from 'react';

import {
    IDLE_MAZE_TOOL,
    type MazeGenerateInput,
    type MazeToolState,
} from './useMazeToolState';

import { useBattleSceneActions } from '@/lib/hooks/battle/scene/context/useBattleScene';
import type { MazeActionData } from '@/types/api';

export type MazeReshuffleMode = 'walls' | 'scatter' | 'tunnel';

export interface MazeCommands {
    generate(input: MazeGenerateInput): void;
    reshuffle(
        mode: MazeReshuffleMode,
        opts: { teleportPairs: number; fogPatches: number }
    ): void;
    toggleDark(): void;
    toggleDynamicLight(): void;
    scatterStarts(): void;
}

interface Params {
    dark: boolean;
    dynamicLight: boolean;
    patch: MazeToolState['patch'];
    send(data: MazeActionData): void;
}

/** The buttons of the maze toolbar that act at once, without a click on the map. */
export function useMazeCommands({
    dark,
    dynamicLight,
    patch,
    send,
}: Params): MazeCommands {
    const { actions } = useBattleSceneActions();

    const { mutate: setAmbientLight } = actions.mapLight;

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

    const reshuffle = useCallback<MazeCommands['reshuffle']>(
        (mode, opts) => send({ op: 'reshuffle', mode, ...opts }),
        [send]
    );

    const toggleDark = useCallback(
        () => send({ op: 'dark', on: !dark }),
        [send, dark]
    );

    const toggleDynamicLight = useCallback(
        () => setAmbientLight({ ambientLight: dynamicLight ? null : 'darkness' }),
        [setAmbientLight, dynamicLight]
    );

    const scatterStarts = useCallback(
        () => send({ op: 'scatterStarts' }),
        [send]
    );

    return useMemo(
        () => ({
            generate,
            reshuffle,
            toggleDark,
            toggleDynamicLight,
            scatterStarts,
        }),
        [generate, reshuffle, toggleDark, toggleDynamicLight, scatterStarts]
    );
}
