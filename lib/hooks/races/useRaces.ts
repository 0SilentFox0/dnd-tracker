import { useQuery } from '@tanstack/react-query';

import { raceKeys } from './keys';

import { createRace, deleteRace, getRaces, updateRace } from '@/lib/api/races';
import { battleKeys } from '@/lib/hooks/battles/keys';
import { characterKeys } from '@/lib/hooks/characters/keys';
import { useCrudMutation } from '@/lib/hooks/common';
import { moduleQueryKeys } from '@/lib/hooks/systems/module-queries';
import { unitKeys } from '@/lib/hooks/units/keys';
import { REFERENCE_STALE_MS } from '@/lib/providers/query-provider';
import type { Race, RaceFormData } from '@/types/content/races';

const raceDependentKeys = (campaignId: string) => [
    raceKeys.list(campaignId),
    unitKeys.list(campaignId),
    characterKeys.lists(campaignId),
    ...moduleQueryKeys('races', campaignId),
    battleKeys.balance(campaignId),
];

export function useRaces(campaignId: string, opts?: { enabled?: boolean }) {
    return useQuery<Race[]>({
        queryKey: raceKeys.list(campaignId),
        staleTime: REFERENCE_STALE_MS,
        queryFn: () => getRaces(campaignId),
        enabled: opts?.enabled ?? true,
    });
}

export function useCreateRace(campaignId: string) {
    return useCrudMutation({
        mutationFn: (data: RaceFormData) => createRace(campaignId, data),
        invalidateKeys: [raceKeys.list(campaignId)],
    });
}

export function useUpdateRace(campaignId: string) {
    return useCrudMutation({
        mutationFn: ({
            raceId,
            data,
        }: {
            raceId: string;
            data: Partial<RaceFormData>;
        }) => updateRace(campaignId, raceId, data),
        invalidateKeys: raceDependentKeys(campaignId),
    });
}

export function useDeleteRace(campaignId: string, errorText?: string) {
    return useCrudMutation({
        errorText,
        mutationFn: (raceId: string) => deleteRace(campaignId, raceId),
        invalidateKeys: raceDependentKeys(campaignId),
    });
}
