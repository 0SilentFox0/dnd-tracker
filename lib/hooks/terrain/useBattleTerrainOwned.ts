'use client';

import { useQuery } from '@tanstack/react-query';

import { terrainKeys } from './keys';

import { getTerrainScene } from '@/lib/api/terrain';

export function useBattleTerrainOwned(campaignId: string, mapId: string): boolean {
    const ref = { kind: 'battle', campaignId, mapId } as const;

    const { data } = useQuery({
        queryKey: terrainKeys.scene(ref),
        queryFn: () => getTerrainScene(ref),
        staleTime: 0,
    });

    return !!data?.scene;
}
