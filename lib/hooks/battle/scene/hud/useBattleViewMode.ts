'use client';

import {
    createKeyedStorage,
    createStorageValue,
    useStorageValue,
} from '@/lib/hooks/common';

export type BattleViewMode = 'map' | 'columns';

const storeOf = createKeyedStorage((battleId) =>
    createStorageValue<BattleViewMode>(`battle-view-mode:${battleId}`, 'map', {
        parse: (raw) => (raw === 'columns' ? 'columns' : 'map'),
        serialize: (mode) => mode,
    })
);

export function useBattleViewMode(
    battleId: string
): [BattleViewMode, (mode: BattleViewMode) => void] {
    const store = storeOf(battleId);

    return [useStorageValue(store, 'map'), store.set];
}
