'use client';

import { useProfile } from '../ProfileContext';

import { systemUiOf } from '@/components/systems';
import { useCampaignSystem } from '@/lib/hooks/systems';

export function RestPanels() {
    const { campaignId, sheet } = useProfile();

    const { system } = useCampaignSystem(campaignId, sheet.system);

    const panels = systemUiOf(system.key, system.modules).rest?.panels;

    return <>{panels?.map((Panel, i) => <Panel key={i} />)}</>;
}
