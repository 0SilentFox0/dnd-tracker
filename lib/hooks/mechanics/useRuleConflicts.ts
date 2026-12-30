'use client';

import { useQuery } from '@tanstack/react-query';

import { getActionFacts, getMagicFacts } from '@/lib/api/rules';
import { campaignKeys } from '@/lib/hooks/campaigns/keys';
import type { RulesFormState } from '@/lib/hooks/rules-form';
import { allConflicts } from '@/lib/utils/rules/conflicts/all';
import { magicConflictFacts } from '@/lib/utils/rules/magic-layers/conflict-facts';

export function useRuleConflicts({ campaignId, data }: RulesFormState) {
    const magic = useQuery({
        queryKey: campaignKeys.magicFacts(campaignId),
        queryFn: () => getMagicFacts(campaignId),
    }).data;

    const actions = useQuery({
        queryKey: campaignKeys.actionFacts(campaignId),
        queryFn: () => getActionFacts(campaignId),
    }).data;

    return allConflicts(data, {
        magic: magic && magicConflictFacts(data, magic),
        actions,
    });
}
