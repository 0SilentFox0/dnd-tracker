'use client';

import { useQueryClient } from '@tanstack/react-query';

import { battleMapKeys } from './keys';

import { getBattleMap } from '@/lib/api/battle-maps';
import type { BattleMapInput, BattleMapSaveInput } from '@/lib/schemas/maps/battle-maps';

/** Builds a save base from the server copy of a map, so `expectedVersion` is never stale and host drafts are not committed. */
export function useFreshMapSaveBase(campaignId: string) {
    const queryClient = useQueryClient();

    return async (mapId: string, name?: string): Promise<BattleMapSaveInput> => {
        const full = await queryClient.fetchQuery({
            queryKey: battleMapKeys.detail(campaignId, mapId),
            queryFn: () => getBattleMap(campaignId, mapId),
            staleTime: 0,
        });

        return {
            name: name ?? full.name,
            map: full.map as BattleMapInput['map'],
            walls: full.walls,
            bars: full.bars,
            expectedVersion: full.version,
        };
    };
}
