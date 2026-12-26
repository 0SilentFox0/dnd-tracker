'use client';

import { useEffect } from 'react';

import { BattleStatus } from '@/lib/constants/battle';
import {
    useBattleSceneData,
    useBattleSceneStatus,
} from '@/lib/hooks/battle/scene/context/useBattleScene';
import { turnStartOutcome } from '@/lib/hooks/battle/turn/turn-start-check';
import { useNextTurn } from '@/lib/hooks/battles';
import { hasOpenChecks } from '@/lib/utils/battle/checks/queue';

export const MAZE_DARK_SKIP_MS = 1500;

const silent = { onConflict: () => undefined };

export function useMazeDarkAutoSkip(): void {
    const { campaignId, battleId, battle, viewer, turn } = useBattleSceneData();

    const { anyPending } = useBattleSceneStatus();

    const nextTurn = useNextTurn(campaignId, battleId, silent);

    const { mutate } = nextTurn;

    const current = turn.current;

    const mine =
        viewer.isDM ||
        (!!viewer.userId && current?.basicInfo.controlledBy === viewer.userId);

    const armed =
        battle.status === BattleStatus.ACTIVE &&
        !!battle.map?.maze?.dark &&
        !!current &&
        mine &&
        turnStartOutcome(battle, current.basicInfo.id) === undefined &&
        !hasOpenChecks(battle.initiativeOrder ?? []) &&
        !anyPending;

    const { version, currentTurnIndex } = battle;

    useEffect(() => {
        if (!armed) return;

        const timer = setTimeout(() => mutate({}), MAZE_DARK_SKIP_MS);

        return () => clearTimeout(timer);
    }, [armed, version, currentTurnIndex, mutate]);
}
