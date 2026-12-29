'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { getCampaignRules, updateCampaignRules } from '@/lib/api/rules';
import { invalidateCampaignExceptRules } from '@/lib/hooks/campaigns/invalidate';
import { campaignKeys } from '@/lib/hooks/campaigns/keys';
import { REFERENCE_STALE_MS } from '@/lib/providers/query-provider';
import type { RulesetPatch } from '@/lib/utils/rules';
import { preloadSystem } from '@/lib/utils/rules/systems/composition/preload';
import type { CampaignRulesView } from '@/types/campaign/campaigns';

export function useCampaignRules(
    campaignId: string,
    opts?: { initial?: CampaignRulesView }
) {
    return useQuery({
        queryKey: campaignKeys.rules(campaignId),
        queryFn: () => getCampaignRules(campaignId),
        enabled: !!campaignId && !opts?.initial,
        initialData: opts?.initial,
        staleTime: REFERENCE_STALE_MS,
    });
}

export function useUpdateCampaignRules(campaignId: string) {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (patch: RulesetPatch) =>
            updateCampaignRules(campaignId, patch),
        onSuccess: async (rules, patch) => {
            await preloadSystem(rules.system);

            queryClient.setQueryData(campaignKeys.rules(campaignId), rules);

            // a switch of payment rewrote the heroes too
            if (patch.conversion)
                await invalidateCampaignExceptRules(queryClient, campaignId);
        },
    });
}
