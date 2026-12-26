'use client';

import { useQuery } from '@tanstack/react-query';

import { spellKeys } from './keys';

import { getSpellProfile } from '@/lib/api/spell-profile';
import { LOCATION_PAGE_STALE_MS } from '@/lib/constants/campaign/world';

export function useSpellProfile(campaignId: string, spellId: string) {
    return useQuery({
        queryKey: spellKeys.profile(campaignId, spellId),
        queryFn: () => getSpellProfile(campaignId, spellId),
        staleTime: LOCATION_PAGE_STALE_MS,
    });
}
