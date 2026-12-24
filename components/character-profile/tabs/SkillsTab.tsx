'use client';

import { FeatsBlock } from '../hero/FeatsBlock';
import { RacePassive } from '../hero/RacePassive';
import { SheetEffectsList } from '../hero/SheetEffectsList';
import { useProfile } from '../ProfileContext';
import { ChargesList } from '../rest/ChargesList';

import { systemUiOf } from '@/components/systems';
import type { HeroLevelUpTarget } from '@/components/systems/types';
import { useCampaignSystem } from '@/lib/hooks/systems';

export function SkillsTab({
    manage = false,
    levelUp,
}: {
    manage?: boolean;
    levelUp?: HeroLevelUpTarget;
}) {
    const { campaignId, sheet } = useProfile();

    const { system, ready } = useCampaignSystem(campaignId, sheet.system);

    const ui = systemUiOf(system.key, system.modules);

    const PathTab = ui.hero?.PathTab;

    return (
        <div className="space-y-4">
            {PathTab && <PathTab levelUp={levelUp} />}
            <FeatsBlock />
            <RacePassive />
            <SheetEffectsList />
            <ChargesList />
            {ready &&
                ui.sheet?.pathPanels?.map((Panel, i) => (
                    <Panel key={i} manage={manage} />
                ))}
        </div>
    );
}
