'use client';

import { useCallback, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { BattleStatus } from '@/lib/constants/battle';
import {
    type DialogState,
    useAwaitingDmDialog,
} from '@/lib/hooks/battle/dm/useAwaitingDmDialog';
import { useBattleActions } from '@/lib/hooks/battle/dm/useBattleActions';
import { useBattleLogHistory } from '@/lib/hooks/battle/scene/useBattleLogHistory';
import { useDisplayEffectMap } from '@/lib/hooks/battle/scene/useDisplayEffectMap';
import { useLiveBattle } from '@/lib/hooks/battle/scene/useLiveBattle';
import { useParticipantClick } from '@/lib/hooks/battle/scene/useParticipantClick';
import { useSceneIntents } from '@/lib/hooks/battle/scene/useSceneIntents';
import { useBattleToast } from '@/lib/hooks/battle/turn/useBattleToast';
import type { BattleSceneValue } from '@/lib/hooks/battle/types';
import { battleQueryKey } from '@/lib/hooks/battles';
import { usePlayerView } from '@/lib/hooks/common';
import { useText } from '@/lib/i18n/use-text';
import { deriveScene, NO_ORDER } from '@/lib/utils/battle/view';
import type { BattleScene } from '@/types/api';
import type { BattleLogState, DmControl, ResultFx } from '@/types/battle-scene';
export {
    BattleSceneActionsContext,
    BattleSceneChromeContext,
    BattleSceneDataContext,
    BattleSceneIntentsContext,
    BattleSceneStatusContext,
    useBattleSceneActions,
    useBattleSceneChrome,
    useBattleSceneData,
    useBattleSceneIntents,
    useBattleSceneStatus,
} from '@/lib/hooks/battle/scene/sceneContextHooks';
export { useBattleSceneDataValue } from '@/lib/hooks/battle/scene/useBattleSceneDataValue';

export function useBattleSceneValue(
    campaignId: string,
    battleId: string,
    userId: string | null
) {
    const queryClient = useQueryClient();

    const toast = useBattleToast();

    const text = useText();

    const { show } = toast;

    const [dmControlledId, setDmControlledId] = useState<string | null>(null);

    const [selectedId, select] = useState<string | null>(null);

    const [log, setLog] = useState<BattleLogState>({
        open: false,
        focus: null,
    });

    const openLog = useCallback((focus: number | null = null) => {
        select(null);
        setLog({ open: true, focus });
    }, []);

    const closeLog = useCallback(
        () => setLog({ open: false, focus: null }),
        []
    );

    const {
        battle,
        isMapPending,
        loading: isLoading,
        error: mapError,
        retry,
        tiles,
        connection,
    } = useLiveBattle({ campaignId, battleId }, userId, { notify: show, text });

    const actions = useBattleActions(campaignId, battleId, show);

    const readBattle = useCallback(
        () =>
            queryClient.getQueryData<BattleScene>(
                battleQueryKey(campaignId, battleId)
            ),
        [queryClient, campaignId, battleId]
    );

    const logHistory = useBattleLogHistory(
        campaignId,
        battleId,
        battle?.battleLog
    );

    const flag = usePlayerView({ kind: 'battle', id: battleId });

    const realIsDM = battle?.isDM === true;

    const playerViewOn = realIsDM && flag.enabled;

    const derived = useMemo(
        () =>
            battle
                ? deriveScene(battle, userId, dmControlledId, {
                      playerView: playerViewOn,
                  })
                : null,
        [battle, userId, dmControlledId, playerViewOn]
    );

    const intents = useSceneIntents({
        battle,
        currentId: derived?.turn.current?.basicInfo.id,
        playerView: playerViewOn,
    });

    const playerView = useMemo(
        () => ({
            available: realIsDM,
            enabled: playerViewOn,
            toggle: flag.toggle,
        }),
        [realIsDM, playerViewOn, flag.toggle]
    );

    const awaitingDm = useAwaitingDmDialog(
        !!derived?.viewer.isDM,
        derived?.awaiting ?? null
    );

    const [resultDismissed, setResultDismissed] = useState(false);

    const resultScreen: DialogState = {
        open: battle?.status === BattleStatus.COMPLETED && !resultDismissed,
        setOpen: (open) => setResultDismissed(!open),
    };

    const order = battle?.initiativeOrder;

    const effects = useDisplayEffectMap(order ?? NO_ORDER, battle?.rules);

    const dmControl = useMemo<DmControl>(
        () => ({ id: dmControlledId, set: setDmControlledId }),
        [dmControlledId]
    );

    const [resultFx, showResult] = useState<ResultFx | null>(null);

    const anyPending = Object.values(actions).some((m) => m.isPending);

    const clickParticipant = useParticipantClick(
        battle && derived
            ? {
                  battle,
                  isDM: derived.viewer.isDM,
                  turn: derived.turn,
                  anyPending,
                  attackReady: intents.attackReady,
                  select,
                  requestAttack: intents.requestAttack,
                  notify: (reason) => show(text(reason)),
              }
            : null
    );

    if (!battle || !derived || isMapPending)
        return { value: null, loading: isLoading, error: mapError, retry };

    const value: BattleSceneValue = {
        campaignId,
        battleId,
        battle,
        ...(tiles && {
            tileChunks: tiles.chunks,
            tileVersion: tiles.version,
        }),
        ...derived,
        effects,
        dialogs: { awaitingDm, resultScreen },
        connection,
        dmControl,
        playerView,
        selectedId,
        select,
        clickParticipant,
        intents,
        toast,
        result: { fx: resultFx, show: showResult },
        log: { ...log, show: openLog, close: closeLog },
        readBattle,
        logHistory,
        actions,
        anyPending,
    };

    return { value, loading: isLoading, error: null, retry };
}
