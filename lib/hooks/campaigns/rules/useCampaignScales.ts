'use client';

import { useCampaignRules } from './useCampaignRules';

import { storedCustomConditions } from '@/lib/utils/rules/custom-conditions';
import type { Scale } from '@/lib/utils/rules/scales/schema';

const NONE: Scale[] = [];

const NO_CONDITIONS: ReturnType<typeof storedCustomConditions> = [];

export function useCampaignScales(campaignId: string): Scale[] {
    return useCampaignRules(campaignId).data?.scales?.list ?? NONE;
}

export function useCampaignConditions(campaignId: string) {
    const rules = useCampaignRules(campaignId).data;

    return rules?.conditions ? storedCustomConditions(rules) : NO_CONDITIONS;
}
