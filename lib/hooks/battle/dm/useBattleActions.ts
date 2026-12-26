'use client';

import { useCallback } from 'react';
import { useTranslations } from 'next-intl';

import { useModeActions } from '@/lib/hooks/battle/modes/actions';
import type { BattleSceneActions } from '@/lib/hooks/battle/types';
import {
    useAbilityAction,
    useAddBattleParticipant,
    useAttack,
    useAuraZone,
    useBattleConditions,
    useBattleCoreAction,
    useBonusAction,
    useCastSpell,
    useCheckRollOp,
    useCompleteBattle,
    useCounterWindowOp,
    useInitiativeReorder,
    useInitiativeRoll,
    useMapBackground,
    useMapDoorToggle,
    useMapEdgeRemove,
    useMapFog,
    useMapLight,
    useMapLook,
    useMapMotion,
    useMapMoveColor,
    useMapTerrain,
    useMapUpdate,
    useMapWalls,
    useMapWeather,
    useMoveParticipant,
    useNextTurn,
    useRefreshBattleSources,
    useResetBattle,
    useResolvePlanItem,
    useRevealBattleParticipants,
    useRollbackBattleAction,
    useScaleBattleUnits,
    useSensorMove,
    useStartBattle,
    useSwapGear,
    useSystemBattleAction,
    useSystemCondition,
    useUnitControl,
    useUpdateBattleParticipant,
    useUpdateBattlePlan,
    useZoneMove,
} from '@/lib/hooks/battles';

export function useBattleActions(
    campaignId: string,
    battleId: string,
    showToast: (message: string) => void
): BattleSceneActions {
    const t = useTranslations('battle.notify');

    const onConflict = useCallback(
        () => showToast(t('conflict')),
        [showToast, t]
    );

    const o = { onConflict, onFailure: showToast };

    return {
        nextTurn: useNextTurn(campaignId, battleId, o),
        attack: useAttack(campaignId, battleId, o),
        system: useSystemBattleAction(campaignId, battleId, o),
        move: useMoveParticipant(campaignId, battleId, o),
        mapTerrain: useMapTerrain(campaignId, battleId, o),
        mapWalls: useMapWalls(campaignId, battleId, o),
        mapEdgeRemove: useMapEdgeRemove(campaignId, battleId, o),
        mapFog: useMapFog(campaignId, battleId, o),
        mapDoorToggle: useMapDoorToggle(campaignId, battleId, o),
        mapUpdate: useMapUpdate(campaignId, battleId, o),
        ...useModeActions(campaignId, battleId, o),
        mapMotion: useMapMotion(campaignId, battleId, o),
        mapMoveColor: useMapMoveColor(campaignId, battleId, o),
        mapBackground: useMapBackground(campaignId, battleId, o),
        mapLight: useMapLight(campaignId, battleId, o),
        mapLook: useMapLook(campaignId, battleId, o),
        mapWeather: useMapWeather(campaignId, battleId, o),
        bonusAction: useBonusAction(campaignId, battleId, o),
        abilityAction: useAbilityAction(campaignId, battleId, o),
        auraZone: useAuraZone(campaignId, battleId, o),
        zoneMove: useZoneMove(campaignId, battleId, o),
        sensorMove: useSensorMove(campaignId, battleId, o),
        castSpell: useCastSpell(campaignId, battleId, o),
        checkRoll: useCheckRollOp(campaignId, battleId, o),
        counterWindow: useCounterWindowOp(campaignId, battleId, o),
        start: useStartBattle(campaignId, battleId, o),
        reset: useResetBattle(campaignId, battleId, o),
        complete: useCompleteBattle(campaignId, battleId, o),
        rollback: useRollbackBattleAction(campaignId, battleId, o),
        addParticipant: useAddBattleParticipant(campaignId, battleId, o),
        reveal: useRevealBattleParticipants(campaignId, battleId, o),
        planUpdate: useUpdateBattlePlan(campaignId, battleId, o),
        planResolve: useResolvePlanItem(campaignId, battleId, o),
        conditions: useBattleConditions(campaignId, battleId, o),
        systemCondition: useSystemCondition(campaignId, battleId, o),
        initiativeReorder: useInitiativeReorder(campaignId, battleId, o),
        initiativeRoll: useInitiativeRoll(campaignId, battleId, o),
        coreAction: useBattleCoreAction(campaignId, battleId, o),
        updateParticipant: useUpdateBattleParticipant(campaignId, battleId, o),
        scaleUnits: useScaleBattleUnits(campaignId, battleId, o),
        unitControl: useUnitControl(campaignId, battleId, o),
        refreshSources: useRefreshBattleSources(campaignId, battleId, o),
        swapGear: useSwapGear(campaignId, battleId, o),
    };
}
