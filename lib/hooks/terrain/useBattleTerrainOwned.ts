'use client';

import { useQuery } from '@tanstack/react-query';

import { terrainKeys } from './keys';

import { getTerrainScene } from '@/lib/api/terrain';

/** `undefined` while the answer is unknown (loading or failed), so callers do not fall back to the legacy art editor. */
export function useBattleTerrainOwned(campaignId: string, mapId: string): boolean | undefined {
    const ref = { kind: 'battle', campaignId, mapId } as const;

    const { data, isSuccess } = useQuery({
        queryKey: terrainKeys.scene(ref),
        queryFn: () => getTerrainScene(ref),
        staleTime: 0,
    });

    return isSuccess ? !!data?.scene : undefined;
}
