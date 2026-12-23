import type { QueryClient, QueryKey } from '@tanstack/react-query';

import { applyBattleDelta } from '@/lib/utils/battle/client/apply-delta';
import type {
    BattleRefetchSignal,
    BattleScene,
    ClientBattleDelta,
} from '@/types/api';

export const mergeBattleDelta = (
    cached: BattleScene | undefined,
    delta: ClientBattleDelta | BattleRefetchSignal
): BattleScene | 'refetch' =>
    !cached || 'refetch' in delta ? 'refetch' : applyBattleDelta(cached, delta);

export function writeBattleDelta(
    queryClient: QueryClient,
    key: QueryKey,
    delta: ClientBattleDelta | BattleRefetchSignal
): Promise<void> {
    const next = mergeBattleDelta(
        queryClient.getQueryData<BattleScene>(key),
        delta
    );

    if (next === 'refetch')
        return queryClient.invalidateQueries({ queryKey: key });

    queryClient.setQueryData(key, next);

    return Promise.resolve();
}
