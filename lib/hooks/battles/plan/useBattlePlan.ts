import { useQueryClient } from '@tanstack/react-query';

import { battleQueryKey } from '../keys';
import {
    useBattle,
    useResolvePlanItem,
    useUpdateBattlePlan,
} from '../useBattles';

import { ApiError } from '@/lib/api/client';
import type { PlanUpdateBody } from '@/lib/schemas/battle/plan';
import { planIssuePaths } from '@/lib/utils/battle/plan/issues';
import type { BattleScene } from '@/types/api';
import type { PendingPlanItem, PlanTrigger } from '@/types/battle/plan';

export function useBattlePlan(campaignId: string, battleId: string) {
    const queryClient = useQueryClient();

    const { data } = useBattle(campaignId, battleId, { pausePolling: true });

    const save = useUpdateBattlePlan(campaignId, battleId);

    const resolve = useResolvePlanItem(campaignId, battleId);

    const plan = data?.plan ?? null;

    const pending: PendingPlanItem[] = plan?.state.pending ?? [];

    return {
        plan,
        pending,
        save: {
            // TerrainDamage.dice is optional in the client type; the server schema validates it
            send: async (
                triggers: PlanTrigger[],
                base?: Record<string, string>
            ) => {
                await save.mutateAsync({
                    triggers: triggers as PlanUpdateBody['triggers'],
                    _base: base,
                });

                // the delta of the answer is in the cache by now
                const scene = queryClient.getQueryData<BattleScene>(
                    battleQueryKey(campaignId, battleId)
                );

                return scene && (scene.plan?.triggers ?? []);
            },
            isPending: save.isPending,
            error: save.error,
            issues:
                save.error instanceof ApiError
                    ? planIssuePaths(save.error.body)
                    : [],
        },
        resolve: { mutate: resolve.mutate, isPending: resolve.isPending },
    };
}
