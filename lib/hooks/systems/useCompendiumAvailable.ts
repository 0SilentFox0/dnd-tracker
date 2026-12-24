'use client';

import { useCampaignSystemSelection } from '@/lib/hooks/campaigns';
import { compendiumAvailable } from '@/lib/utils/compendium-import/available';

export function useCompendiumAvailable(campaignId: string): boolean {
    const system = useCampaignSystemSelection(campaignId);

    return !!system && compendiumAvailable(system);
}
