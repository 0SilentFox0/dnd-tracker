'use client';

import { useQuery } from '@tanstack/react-query';

import { terrainKeys } from './keys';

/** Loaded with the first mask: the materials of the painter are not part of a battle page. */
const loadAnim = async (url: string) => (await import('@/lib/utils/canvas/terrain/anim/anim-layers')).loadTerrainAnim(url);

/** Water/lava animation layers of a baked terrain map; null while loading, when absent or when the PNG cannot be read. */
export function useTerrainAnim(url: string | null | undefined) {
    const { data } = useQuery({
        queryKey: terrainKeys.anim(url ?? ''),
        queryFn: () => loadAnim(url as string).catch(() => null),
        enabled: !!url,
        staleTime: Infinity,
        gcTime: 5 * 60_000,
        retry: false,
    });

    return data ?? null;
}
