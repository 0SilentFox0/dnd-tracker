'use client';

import { createContext, useContext } from 'react';

import type {
    BattleSceneActionsSlice,
    BattleSceneIntentsSlice,
    BattleSceneStatusSlice,
} from '@/lib/hooks/battle/scene/useBattleSceneSlices';
import type {
    BattleSceneChrome,
    BattleSceneData,
    BattleSceneValue,
} from '@/lib/hooks/battle/types';

export const BattleSceneContext = createContext<BattleSceneValue | null>(null);

export const BattleSceneDataContext = createContext<BattleSceneData | null>(
    null
);

export function useBattleScene(): BattleSceneValue {
    const value = useContext(BattleSceneContext);

    if (!value) throw new Error('useBattleScene requires BattleSceneProvider');

    return value;
}

export const BattleSceneIntentsContext =
    createContext<BattleSceneIntentsSlice | null>(null);

export const BattleSceneActionsContext =
    createContext<BattleSceneActionsSlice | null>(null);

export const BattleSceneStatusContext =
    createContext<BattleSceneStatusSlice | null>(null);

export function useBattleSceneIntents(): BattleSceneIntentsSlice {
    const value = useContext(BattleSceneIntentsContext);

    if (!value)
        throw new Error('useBattleSceneIntents requires BattleSceneProvider');

    return value;
}

export function useBattleSceneActions(): BattleSceneActionsSlice {
    const value = useContext(BattleSceneActionsContext);

    if (!value)
        throw new Error('useBattleSceneActions requires BattleSceneProvider');

    return value;
}

/** Pending and failed flags of the operations; a component that only starts one reads `useBattleSceneActions`. */
export function useBattleSceneStatus(): BattleSceneStatusSlice {
    const value = useContext(BattleSceneStatusContext);

    if (!value)
        throw new Error('useBattleSceneStatus requires BattleSceneProvider');

    return value;
}

export function useBattleSceneData(): BattleSceneData {
    const value = useContext(BattleSceneDataContext);

    if (!value)
        throw new Error('useBattleSceneData requires BattleSceneProvider');

    return value;
}

export const BattleSceneChromeContext =
    createContext<BattleSceneChrome | null>(null);

export function useBattleSceneChrome(): BattleSceneChrome {
    const value = useContext(BattleSceneChromeContext);

    if (!value)
        throw new Error('useBattleSceneChrome requires BattleSceneProvider');

    return value;
}
