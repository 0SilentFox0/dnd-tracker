'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { battleMapKeys } from './keys';
import { useBattleMaps } from './useBattleMaps';

import { getBattleMap } from '@/lib/api/battle-maps';

export function useMapBackgroundPicker(campaignId: string) {
    const queryClient = useQueryClient();

    const { data: maps = [] } = useBattleMaps(campaignId);

    const [isPending, setPending] = useState(false);

    const [failed, setFailed] = useState(false);

    const pick = async (mapId: string): Promise<string | null> => {
        setPending(true);
        setFailed(false);

        try {
            const full = await queryClient.fetchQuery({
                queryKey: battleMapKeys.detail(campaignId, mapId),
                queryFn: () => getBattleMap(campaignId, mapId),
                staleTime: 0,
            });

            const background = full.map.background ?? null;

            if (!background) setFailed(true);

            return background;
        } catch {
            setFailed(true);

            return null;
        } finally {
            setPending(false);
        }
    };

    return { maps, pick, isPending, failed };
}
