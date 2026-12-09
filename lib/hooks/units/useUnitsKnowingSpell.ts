import { useQuery } from '@tanstack/react-query';

import { unitKeys } from './keys';

import { getUnitsKnowingSpell, type UnitListItem } from '@/lib/api/units';
import { REFERENCE_STALE_MS } from '@/lib/providers/query-provider';

export function useUnitsKnowingSpell(campaignId: string, spellId: string) {
    return useQuery<UnitListItem[]>({
        queryKey: unitKeys.knowing(campaignId, spellId),
        queryFn: () => getUnitsKnowingSpell(campaignId, spellId),
        staleTime: REFERENCE_STALE_MS,
        enabled: !!campaignId && !!spellId,
    });
}
