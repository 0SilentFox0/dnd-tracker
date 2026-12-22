'use client';

import { useTranslations } from 'next-intl';

import { wfrpBinding } from './characteristics-binding';
import { CharacteristicsEditor } from './CharacteristicsEditor';
import { SkillAdvancesEditor } from './SkillAdvancesEditor';

import { HudSection } from '@/components/hud/form';
import type { StatsFieldsProps } from '@/components/systems/types';

export function StatsFields({ bindings, part }: StatsFieldsProps) {
    const t = useTranslations('characters.wfrp');

    const characteristics = wfrpBinding(bindings.characteristics);

    return (
        <>
            {part !== 'second' && (
                <HudSection title={t('characteristics')}>
                    <CharacteristicsEditor binding={characteristics} />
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
