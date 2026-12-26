'use client';

import { useTranslations } from 'next-intl';

import { wfrpBinding } from './characteristics-binding';
import { CharacteristicsEditor } from './CharacteristicsEditor';

import { HudSection } from '@/components/hud/form';
import type { StatsFieldsProps } from '@/components/systems/types';
import { useCampaignRules } from '@/lib/hooks/systems-kit';
import { SkillAdvancesEditor } from '@/systems/wfrp/ui/skills/SkillAdvancesEditor';

export function StatsFields({ bindings, campaignId, part }: StatsFieldsProps) {
    const t = useTranslations('characters.wfrp');

    const { data: rules } = useCampaignRules(campaignId);

    const characteristics = wfrpBinding(bindings.characteristics);

    return (
        <>
            {part !== 'second' && (
                <HudSection title={t('characteristics')}>
                    <CharacteristicsEditor
                        binding={characteristics}
                        rules={rules}
                    />
                </HudSection>
            )}
            {part !== 'first' && (
                <HudSection title={t('skills')}>
                    <SkillAdvancesEditor binding={characteristics} />
                </HudSection>
            )}
        </>
    );
}
