import { useQuery } from '@tanstack/react-query';

import { characterKeys } from './keys';

import { getTravelDestinations } from '@/lib/api/characters';

export function useTravelDestinations(
    campaignId: string,
    characterId: string,
    enabled: boolean
) {
    return useQuery({
        queryKey: characterKeys.travelDestinations(campaignId, characterId),
        queryFn: () => getTravelDestinations(campaignId, characterId),
        enabled,
    });
}
