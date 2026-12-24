'use client';

import { skipToken, useQuery } from '@tanstack/react-query';

import { terrainKeys } from './keys';

import { getTerrainScene } from '@/lib/api/terrain';

/** Painted terrain of a map, read once per visit: the painter loads its own copy, a save puts the new record here. */
export function useBattleTerrain(campaignId: string, mapId: string, enabled = true) {
    const ref = { kind: 'battle', campaignId, mapId } as const;

    return useQuery({
        queryKey: terrainKeys.scene(ref),
        queryFn: enabled ? () => getTerrainScene(ref) : skipToken,
        staleTime: Infinity,
        gcTime: 0,
    });
}
