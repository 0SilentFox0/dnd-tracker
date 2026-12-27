'use client';

import { useCampaignRules } from './useCampaignRules';

import type { Scale } from '@/lib/utils/rules/scales/schema';
import { storedCustomConditions } from '@/lib/utils/rules/stored-conditions';

const NONE: Scale[] = [];

export function useCampaignScales(campaignId: string): Scale[] {
    return useCampaignRules(campaignId).data?.scales?.list ?? NONE;
}

export function useCampaignConditions(campaignId: string) {
    return storedCustomConditions(useCampaignRules(campaignId).data);
}
