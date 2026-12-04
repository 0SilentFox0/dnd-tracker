import { useQuery } from '@tanstack/react-query';

import { characterKeys } from './keys';

import { getTravelDestinations } from '@/lib/api/characters';

const STALE_MS = 30_000;

export function useTravelDestinations(
    campaignId: string,
    characterId: string,
    enabled: boolean
) {
    return useQuery({
        queryKey: characterKeys.travelDestinations(campaignId, characterId),
        queryFn: () => getTravelDestinations(campaignId, characterId),
        enabled,
        staleTime: STALE_MS,
    });
}
