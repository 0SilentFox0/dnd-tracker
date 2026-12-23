import { useQuery, useQueryClient } from '@tanstack/react-query';

import { battleKeys } from './keys';

import { getBattleSummary } from '@/lib/api/battles';
import type { BattleScene } from '@/types/api';

export function useBattleSummary(
    campaignId: string,
    battleId: string,
    enabled: boolean
) {
    const finishedAt = useQueryClient().getQueryData<BattleScene>(
        battleKeys.scene(campaignId, battleId)
    )?.completedAt;

    return useQuery({
        queryKey: battleKeys.summary(campaignId, battleId, finishedAt),
        queryFn: () => getBattleSummary(campaignId, battleId),
        enabled,
        staleTime: Infinity,
    });
}
