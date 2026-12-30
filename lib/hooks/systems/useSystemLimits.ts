'use client';

import { useMemo } from 'react';

import { usePageSystem } from '@/lib/hooks/campaign-system';
import { useCampaignRules } from '@/lib/hooks/campaigns';
import { systemLimitsOf } from '@/lib/utils/rules/systems/limits';

export function useSystemLimits(campaignId: string) {
    const rules = useCampaignRules(campaignId).data;

    return useMemo(() => systemLimitsOf(rules), [rules]);
}

/** By the system of the page's campaign alone, without a request; outside a campaign the default limits */
export function usePageLimitRules() {
    const system = usePageSystem();

    return useMemo(() => system && { system }, [system]);
}
