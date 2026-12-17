'use client';

import { useQuery } from '@tanstack/react-query';

import { terrainKeys } from './keys';
import { useTerrainMasks } from './useTerrainMasks';

import { getTerrainScene } from '@/lib/api/terrain';
import type { TerrainOwnerRef } from '@/types/terrain';

export function useTerrainScene(ref: TerrainOwnerRef) {
    const { data, isLoading } = useQuery({
        queryKey: terrainKeys.scene(ref),
        queryFn: () => getTerrainScene(ref),
        staleTime: 0,
    });

    const { masks, isLoading: masksLoading, isError: masksError } = useTerrainMasks(
        data?.scene?.masks
    );

    return {
        record: data ?? null,
        masks,
        masksError,
        isLoading: isLoading || masksLoading,
    };
}
