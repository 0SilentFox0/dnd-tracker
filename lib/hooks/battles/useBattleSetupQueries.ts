'use client';

import { useMutation, useQuery } from '@tanstack/react-query';

import { battleKeys } from './keys';

import { getBattleBalance, getBattleBalanceStats } from '@/lib/api/battles';
import { useCharacters } from '@/lib/hooks/characters';
import { useUnits } from '@/lib/hooks/units';
import { fromJson } from '@/lib/utils/common/records/json';
import type { BattleBalanceBody } from '@/types/battle/setup';
import type {
    EntityStats,
    PartyPace,
    SetupCharacter,
    UnitEntityStats,
} from '@/types/battle/setup';

export function useSetupRoster(
    campaignId: string,
    opts?: { enabled?: boolean }
) {
    const characters = useCharacters(campaignId, {
        compact: true,
        enabled: opts?.enabled,
    });

    const units = useUnits(campaignId, opts);

    return {
        characters: fromJson<SetupCharacter[]>(characters.data ?? []),
        units: units.data ?? [],
        isPending: characters.isPending || units.isPending,
    };
}

export function useBattleBalanceStats(campaignId: string) {
    return useQuery({
        queryKey: battleKeys.balance(campaignId),
        queryFn: () => getBattleBalanceStats(campaignId),
        select: (
            d
        ): {
            characterStats: Record<string, EntityStats>;
            unitStats: Record<string, UnitEntityStats>;
            pace?: PartyPace;
        } | null =>
            d.characterStats != null || d.unitStats != null
                ? {
                      characterStats: d.characterStats ?? {},
                      unitStats: d.unitStats ?? {},
                      pace: d.pace,
                  }
                : null,
        enabled: !!campaignId,
    });
}

export function useBattleBalance(campaignId: string) {
    return useMutation({
        mutationFn: (body: BattleBalanceBody) =>
            getBattleBalance(campaignId, body),
    });
}
