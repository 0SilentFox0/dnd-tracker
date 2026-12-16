'use client';

import { useQuery } from '@tanstack/react-query';

import { characterKeys } from './keys';

import { getCharacterSheetSummary } from '@/lib/api/characters';

export function useCharacterSheetSummary(
    campaignId: string,
    characterId: string
) {
    return useQuery({
        queryKey: characterKeys.sheetSummary(campaignId, characterId),
        queryFn: () => getCharacterSheetSummary(campaignId, characterId),
        staleTime: 60_000,
        enabled: !!campaignId && !!characterId,
    });
}
