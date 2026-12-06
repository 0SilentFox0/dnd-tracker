'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { ShowControl } from './useShowControl';

import { startBattle } from '@/lib/api/battles';
import { BattleStatus } from '@/lib/constants/battle';
import { battleKeys } from '@/lib/hooks/battles';
import { battleAction, battleStateOf, type PlayLookup } from '@/lib/utils/scenario/play';
import type { BattleBrief } from '@/types/battle-actions';

export interface BattleLaunch {
    launch(battleId: string): void;
    pending: boolean;
}

/** Starts a prepared battle, then puts it on the show screen. */
export function useBattleLaunch({
    campaignId,
    control,
    lookup,
    onError,
}: {
    campaignId: string;
    control: ShowControl;
    lookup: Pick<PlayLookup, 'battles' | 'show'>;
    onError(error: unknown): void;
}): BattleLaunch {
    const queryClient = useQueryClient();

    const { mutate, isPending } = useMutation({
        mutationFn: async (battleId: string) => {
            const fresh = queryClient.getQueryData<BattleBrief[]>(
                battleKeys.briefs(campaignId)
            );

            const action = battleAction(
                battleStateOf(battleId, {
                    ...lookup,
                    battles: fresh
                        ? new Map(fresh.map((b) => [b.id, b]))
                        : lookup.battles,
                })
            );

            if (action === 'none') return;

            if (action === 'start') await startBattle(campaignId, battleId, {});

            await control.send({ action: 'battle', battleId });
        },
        onSuccess: (_data, battleId) => {
            queryClient.setQueryData<BattleBrief[]>(
                battleKeys.briefs(campaignId),
                (old) =>
                    old?.map((b) =>
                        b.id === battleId && b.status === BattleStatus.PREPARED
                            ? { ...b, status: BattleStatus.ACTIVE }
                            : b
                    )
            );
        },
        onSettled: () => {
            void queryClient.invalidateQueries({
                queryKey: battleKeys.list(campaignId),
            });
            void queryClient.invalidateQueries({
                queryKey: battleKeys.briefs(campaignId),
            });
            void queryClient.invalidateQueries({
                queryKey: battleKeys.active(),
            });
        },
        onError,
    });

    return { launch: mutate, pending: isPending };
}
