'use client';

import { useCampaignRules } from './useCampaignRules';

import type { Scale } from '@/lib/utils/rules/scales/schema';

const NONE: Scale[] = [];

export function useCampaignScales(campaignId: string): Scale[] {
    return useCampaignRules(campaignId).data?.scales?.list ?? NONE;
}
