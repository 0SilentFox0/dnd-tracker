'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';

import { battleMapKeys } from './keys';

import { getBattleMapTiles, getMapArt } from '@/lib/api/battle-maps';

/** The objects and the art one editor starts from: read once, so no later refetch, a failed one included, touches the open editor. */
export function useMapEditorData(campaignId: string, mapId: string) {
    const [session] = useState(() => crypto.randomUUID());

    return useQuery({
        queryKey: battleMapKeys.editor(session),
        queryFn: async () => {
            const [tiles, art] = await Promise.all([
                getBattleMapTiles(campaignId, mapId),
                getMapArt(campaignId, mapId),
            ]);

            return { tiles, art };
        },
        staleTime: Infinity,
        gcTime: 0,
    });
}
