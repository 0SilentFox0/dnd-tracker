'use client';

import { skipToken, useQuery } from '@tanstack/react-query';

import { getCampaignRules } from '@/lib/api/rules';
import { campaignKeys } from '@/lib/hooks/campaigns/keys';
import type { SystemSelection } from '@/lib/utils/rules/systems/catalog';
import type { CampaignRulesView } from '@/types/campaign/campaigns';

/** The campaign layout seeds the selection (no request); `rules` already in the cache (loaded or saved by the DM) take over, nothing is fetched here */
export function useCampaignSystemSelection(
    campaignId: string
): SystemSelection | undefined {
    const rules = useQuery<CampaignRulesView>({
        queryKey: campaignKeys.rules(campaignId),
        // options are shared per key: a skipToken here would break every refetch of the rules
        queryFn: () => getCampaignRules(campaignId),
        enabled: false,
        staleTime: Infinity,
    }).data;

    const seeded = useQuery<SystemSelection>({
        queryKey: campaignKeys.system(campaignId),
        queryFn: skipToken,
        staleTime: Infinity,
    }).data;

    return rules?.system ?? seeded;
}
