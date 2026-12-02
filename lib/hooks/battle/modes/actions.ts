'use client';

import { useMazeAction, useMazeMark } from '@/lib/hooks/battles';
import type { MapModeKey } from '@/lib/utils/battle/modes';

interface ModeActionOptions {
    onConflict: () => void;
    onFailure: (message: string) => void;
}

/** Mutations of every registry mode, called unconditionally (the map mode can change between renders). */
export function useModeActions(
    campaignId: string,
    battleId: string,
    o: ModeActionOptions
) {
    const byMode = {
        maze: {
            maze: useMazeAction(campaignId, battleId, o),
            mazeMark: useMazeMark(campaignId, battleId, o),
        },
    } satisfies Record<MapModeKey, object>;

    return { ...byMode.maze };
}
