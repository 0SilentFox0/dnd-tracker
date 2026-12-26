'use client';

import { createContext, useCallback, useContext, useMemo } from 'react';

import { useBattleSceneData } from '@/lib/hooks/battle/scene/context/useBattleScene';
import type { ModeView } from '@/lib/utils/battle/modes';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle/actions';

export interface ModeViewValue {
    view: ModeView | null;
    visible(p: BattleParticipant): boolean;
    fxLog: BattleAction[];
}

export const ModeViewContext = createContext<ModeViewValue | null>(null);

const seesAll = () => true;

const NO_LOG: BattleAction[] = [];

export function useModeView(): ModeViewValue {
    const value = useContext(ModeViewContext);

    const { battle } = useBattleSceneData();

    const log = battle.battleLog ?? NO_LOG;

    const fallback = useMemo<ModeViewValue>(
        () => ({ view: null, visible: seesAll, fxLog: log }),
        [log]
    );

    return value ?? fallback;
}

export function useModeMarked(): (participantId: string) => boolean {
    const markedIds = useModeView().view?.markedIds;

    return useCallback(
        (participantId) => markedIds?.has(participantId) ?? false,
        [markedIds]
    );
}
