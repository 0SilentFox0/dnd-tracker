'use client';

import { useState } from 'react';

import { useFreshMapSaveBase } from './useFreshMapSaveBase';
import { useRefreshBattleMap } from './useRefreshBattleMap';

import { BATTLE_TERRAIN_MAX_SIDE } from '@/lib/utils/terrain/convert/fit-size';

type Stage = 'painter' | 'reloading' | 'editor';

export const fitsTerrainPainter = ({ cols, rows }: { cols: number; rows: number }) =>
    Math.max(cols, rows) <= BATTLE_TERRAIN_MAX_SIDE;

/** What the map page shows: the terrain painter, the map read again after it, or the map editor. Never two at once. */
export function useTerrainPainter({
    campaignId,
    mapId,
    startOpen,
}: {
    campaignId: string;
    mapId: string;
    startOpen: boolean;
}) {
    const [stage, setStage] = useState<Stage>(startOpen ? 'painter' : 'editor');

    const freshBase = useFreshMapSaveBase(campaignId);

    const refresh = useRefreshBattleMap(campaignId, mapId);

    const close = async (saved: boolean) => {
        setStage('reloading');
        await refresh(saved);
        setStage('editor');
    };

    return {
        stage,
        open: () => setStage('painter'),
        close: (saved: boolean) => void close(saved),
        getSaveBase: () => freshBase(mapId),
    };
}
