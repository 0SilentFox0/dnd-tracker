'use client';

import { useMemo } from 'react';

import { useCampaignRules } from '@/lib/hooks/campaigns';
import { systemLimitsOf } from '@/lib/utils/rules/systems/limits';

export function useSystemLimits(campaignId: string) {
    const rules = useCampaignRules(campaignId).data;

    return useMemo(() => systemLimitsOf(rules), [rules]);
}
