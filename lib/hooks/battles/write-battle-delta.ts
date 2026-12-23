import type { QueryClient, QueryKey } from '@tanstack/react-query';

import type { BattleRecordPatch } from '@/lib/server/battles/record-patch';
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

/** The version rules of a delta for the answer of a battle PATCH */
function mergeBattlePatch(
    cached: BattleScene | undefined,
    { version, changed }: BattleRecordPatch
): BattleScene | 'refetch' {
    if (cached?.version === undefined) return 'refetch';

    if (version <= cached.version) return cached;

    if (version !== cached.version + 1) return 'refetch';

    const { startZones, name, description, participants, ...rest } = changed;

    return {
        ...cached,
        ...rest,
        ...(name && { name }),
        ...(participants && { participants }),
        ...(description !== undefined && {
            description: description ?? undefined,
        }),
        ...(startZones !== undefined &&
            cached.map && {
                map: { ...cached.map, startZones: startZones ?? undefined },
            }),
        version,
    };
}

function writeMerged(
    queryClient: QueryClient,
    key: QueryKey,
    next: BattleScene | 'refetch'
): Promise<void> {
    if (next === 'refetch')
        return queryClient.invalidateQueries({ queryKey: key });

    queryClient.setQueryData(key, next);

    return Promise.resolve();
}

export const writeBattleDelta = (
    queryClient: QueryClient,
    key: QueryKey,
    delta: ClientBattleDelta | BattleRefetchSignal
): Promise<void> =>
    writeMerged(
        queryClient,
        key,
        mergeBattleDelta(queryClient.getQueryData<BattleScene>(key), delta)
    );

export const writeBattlePatch = (
    queryClient: QueryClient,
    key: QueryKey,
    patch: BattleRecordPatch
): Promise<void> =>
    writeMerged(
        queryClient,
        key,
        mergeBattlePatch(queryClient.getQueryData<BattleScene>(key), patch)
    );
