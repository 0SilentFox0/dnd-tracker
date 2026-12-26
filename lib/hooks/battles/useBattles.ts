import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { battleKeys, battleQueryKey } from './keys';
import { makeBattleHook } from './makeBattleHook';
import { writeBattlePatch } from './write-battle-delta';

import { battleOps } from '@/lib/api/battle-ops';
import type { CreateBattleData } from '@/lib/api/battles';
import {
    createBattle,
    deleteAllBattles,
    deleteBattle,
    getBattle,
    getBattleVersion,
    updateBattle,
} from '@/lib/api/battles';
import { clientCapacity } from '@/lib/config/capacity';
import { POLLED_BATTLE_STATUSES } from '@/lib/constants/battle';
import { acceptFullBattle } from '@/lib/utils/battle/client/apply-delta';
import { nextPollDelay } from '@/lib/utils/battle/client/poll-delay';
import type { BattleScene } from '@/types/api';

export function useBattle(
    campaignId: string,
    battleId: string,
    options?: {
        pausePolling?: boolean;
        /** Asks the server on mount even when the cached scene still counts as fresh. */
        checkOnMount?: boolean;
    }
) {
    const queryClient = useQueryClient();

    const queryKey = battleQueryKey(campaignId, battleId);

    return useQuery<BattleScene>({
        queryKey,
        queryFn: async () => {
            const state = queryClient.getQueryState<BattleScene>(queryKey);

            // an invalidated scene is known to be old, a poll only suspects it
            if (state?.data?.version !== undefined && !state.isInvalidated) {
                const { version } = await getBattleVersion(
                    campaignId,
                    battleId
                );

                const cached = queryClient.getQueryData<BattleScene>(queryKey);

                if (cached?.version !== undefined && version <= cached.version)
                    return cached;
            }

            const incoming = await getBattle(campaignId, battleId);

            // read after the answer: deltas may have landed meanwhile
            return acceptFullBattle(
                queryClient.getQueryData<BattleScene>(queryKey),
                incoming
            );
        },
        staleTime: 15_000,
        ...(options?.checkOnMount && { refetchOnMount: 'always' as const }),
        structuralSharing: false,
        refetchInterval: (query) => {
            if (options?.pausePolling) return false;

            const data = query.state.data as BattleScene | undefined;

            if (data && POLLED_BATTLE_STATUSES.includes(data.status))
                return nextPollDelay(
                    query.state.fetchFailureCount,
                    clientCapacity()
                );

            return false;
        },
    });
}

export function useUpdateBattle(campaignId: string, battleId: string) {
    const queryClient = useQueryClient();

    const key = battleQueryKey(campaignId, battleId);

    return useMutation({
        mutationFn: (data: Partial<BattleScene>) =>
            updateBattle(campaignId, battleId, data),
        onSuccess: (data) => {
            if ('changed' in data) void writeBattlePatch(queryClient, key, data);
            else
                queryClient.setQueryData(
                    key,
                    acceptFullBattle(
                        queryClient.getQueryData<BattleScene>(key),
                        data
                    )
                );

            void queryClient.invalidateQueries({
                queryKey: battleKeys.list(campaignId),
            });
        },
    });
}

export function useDeleteBattle(campaignId: string) {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (battleId: string) => deleteBattle(campaignId, battleId),
        onSuccess: () => {
            queryClient.invalidateQueries({
                queryKey: battleKeys.list(campaignId),
            });
        },
    });
}

export function useCreateBattle(campaignId: string) {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (data: CreateBattleData) => createBattle(campaignId, data),
        onSuccess: () =>
            void queryClient.invalidateQueries({
                queryKey: battleKeys.list(campaignId),
            }),
    });
}

export function useDeleteAllBattles(campaignId: string) {
    const router = useRouter();

    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: () => deleteAllBattles(campaignId),
        onSuccess: () => {
            void queryClient.invalidateQueries({
                queryKey: battleKeys.list(campaignId),
            });
            router.refresh();
        },
    });
}

export const useNextTurn = makeBattleHook(battleOps.nextTurn);
export const useAttack = makeBattleHook(battleOps.attack);
export const useSystemBattleAction = makeBattleHook(battleOps.system);
export const useAbilityAction = makeBattleHook(battleOps.abilityAction);
export const useAuraZone = makeBattleHook(battleOps.auraZone);
export const useZoneMove = makeBattleHook(battleOps.zoneMove);

export const useSensorMove = makeBattleHook(battleOps.sensorMove);
export const useMoveParticipant = makeBattleHook(battleOps.move);
export const useMapTerrain = makeBattleHook(battleOps.mapTerrain);
export const useMapWalls = makeBattleHook(battleOps.mapWalls);
export const useMapEdgeRemove = makeBattleHook(battleOps.mapEdgeRemove);
export const useMapFog = makeBattleHook(battleOps.mapFog);

export const useMapDoorToggle = makeBattleHook(battleOps.mapDoorToggle);
export const useMapUpdate = makeBattleHook(battleOps.mapUpdate);
export const useMazeAction = makeBattleHook(battleOps.maze);
export const useMazeMark = makeBattleHook(battleOps.mazeMark);
export const useMapMotion = makeBattleHook(battleOps.mapMotion);
export const useMapMoveColor = makeBattleHook(battleOps.mapMoveColor);
export const useMapBackground = makeBattleHook(battleOps.mapBackground);
export const useMapLight = makeBattleHook(battleOps.mapLight);
export const useMapLook = makeBattleHook(battleOps.mapLook);
export const useMapWeather = makeBattleHook(battleOps.mapWeather);
export const useBonusAction = makeBattleHook(battleOps.bonusAction);
export const useCastSpell = makeBattleHook(battleOps.castSpell);

export const useCheckRollOp = makeBattleHook(battleOps.checkRoll);
export const useCounterWindowOp = makeBattleHook(battleOps.counterWindow);
export const useStartBattle = makeBattleHook(battleOps.start);
export const useResetBattle = makeBattleHook(battleOps.reset);
export const useCompleteBattle = makeBattleHook(battleOps.complete);
export const useRollbackBattleAction = makeBattleHook(battleOps.rollback);
export const useRevealBattleParticipants = makeBattleHook(battleOps.reveal);
export const useUpdateBattlePlan = makeBattleHook(battleOps.planUpdate);
export const useResolvePlanItem = makeBattleHook(battleOps.planResolve);
export const useBattleConditions = makeBattleHook(battleOps.conditions);
export const useSystemCondition = makeBattleHook(battleOps.systemCondition);
export const useInitiativeReorder = makeBattleHook(battleOps.initiativeReorder);
export const useInitiativeRoll = makeBattleHook(battleOps.initiativeRoll);
export const useBattleCoreAction = makeBattleHook(battleOps.coreAction);
export const useAddBattleParticipant = makeBattleHook(battleOps.addParticipant);
export const useUpdateBattleParticipant = makeBattleHook(
    battleOps.updateParticipant
);
export const useScaleBattleUnits = makeBattleHook(battleOps.scaleUnits);
export const useUnitControl = makeBattleHook(battleOps.unitControl);
export const useSwapGear = makeBattleHook(battleOps.swapGear);
export const useRefreshBattleSources = makeBattleHook(battleOps.refreshSources);
