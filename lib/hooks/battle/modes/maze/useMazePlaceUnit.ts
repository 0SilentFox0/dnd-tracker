'use client';

import { useCallback } from 'react';

import { IDLE_MAZE_TOOL, useMazeToolState } from './useMazeToolState';

import { useBattleSceneData } from '@/lib/hooks/battle/scene/context/useBattleScene';
import type { AddParticipantData } from '@/types/battle/actions';

export function useMazePlaceUnit():
    | ((body: AddParticipantData) => void)
    | undefined {
    const { battle, viewer } = useBattleSceneData();

    const { patch } = useMazeToolState();

    const place = useCallback(
        (body: AddParticipantData) =>
            patch({ ...IDLE_MAZE_TOOL, tool: 'placeUnit', pendingUnit: body }),
        [patch]
    );

    return viewer.isDM && battle.map?.maze ? place : undefined;
}
