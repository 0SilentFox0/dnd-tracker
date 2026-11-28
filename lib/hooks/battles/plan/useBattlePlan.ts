import {
    useBattle,
    useResolvePlanItem,
    useUpdateBattlePlan,
} from '../useBattles';

import { ApiError } from '@/lib/api/client';
import type { PlanUpdateBody } from '@/lib/schemas/battle-plan';
import { planIssuePaths } from '@/lib/utils/battle/plan/issues';
import type { PendingPlanItem, PlanTrigger } from '@/types/battle-plan';

export function useBattlePlan(campaignId: string, battleId: string) {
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
            mutate: (triggers: PlanTrigger[], opts?: { onError?: () => void }) =>
                save.mutate(
                    {
                        triggers: triggers as PlanUpdateBody['triggers'],
                    },
                    opts
                ),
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
