'use client';

import { useQuery } from '@tanstack/react-query';

import { terrainKeys } from './keys';

import { fetchMaskBlob } from '@/lib/api/terrain';
import { loadMaskSet } from '@/lib/utils/canvas/terrain/load-masks';

export function useTerrainMasks(urls: string[] | null | undefined) {
    const list = urls ?? [];

    const { data, isLoading, isError } = useQuery({
        queryKey: terrainKeys.masks(list),
        queryFn: () => loadMaskSet(list, fetchMaskBlob),
        enabled: list.length > 0,
        staleTime: Infinity,
        gcTime: 0,
    });

    return { masks: data ?? null, isLoading: list.length > 0 && isLoading, isError };
}
