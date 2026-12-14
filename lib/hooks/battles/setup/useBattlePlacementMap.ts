'use client';

import { useMemo } from 'react';

import type { BattleLibraryMap } from './useBattleLibraryMap';

import { useBattleMap } from '@/lib/hooks/battle-maps';
import type { BattleMapConfig } from '@/types/battle-grid';

export function useBattlePlacementMap({
    campaignId,
    library,
    own,
    initialMap,
}: {
    campaignId: string;
    library: Pick<BattleLibraryMap, 'selectedId' | 'isLinked'>;
    own: BattleMapConfig | null;
    initialMap: BattleMapConfig | null | undefined;
}): BattleMapConfig | null {
    const { selectedId, isLinked } = library;

    const useInitial = !!selectedId && isLinked && !!initialMap;

    const fetchId = selectedId && !useInitial ? selectedId : null;

    const { data } = useBattleMap(campaignId, fetchId ?? '', fetchId !== null);

    return useMemo(() => {
        if (!selectedId) return own;

        if (useInitial) return initialMap ?? null;

        if (!data || data.id !== selectedId) return null;

        return { ...data.map, walls: data.walls, bars: data.bars };
    }, [selectedId, useInitial, initialMap, data, own]);
}
