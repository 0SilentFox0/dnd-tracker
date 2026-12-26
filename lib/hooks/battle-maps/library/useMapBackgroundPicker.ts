'use client';

import { useMemo } from 'react';

import { useBattleMaps } from './useBattleMaps';

export function useMapBackgroundPicker(campaignId: string) {
    const { data: all = [] } = useBattleMaps(campaignId);

    const maps = useMemo(() => all.filter((m) => m.thumb), [all]);

    const pick = (mapId: string): string | null =>
        maps.find((m) => m.id === mapId)?.thumb ?? null;

    return { maps, pick };
}
