import { campaignGet, campaignPatch } from './client';

import type { CampaignLore, CampaignLoreUpdate } from '@/types/campaign/lore';

export const getCampaignLore = (campaignId: string) =>
    campaignGet<CampaignLore>(campaignId, '/lore', { cache: 'no-store' });

export const saveCampaignLore = (
    campaignId: string,
    data: CampaignLoreUpdate
) => campaignPatch<Pick<CampaignLore, 'version'>>(campaignId, '/lore', data);
