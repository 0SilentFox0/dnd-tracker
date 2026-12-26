'use client';

import { useTranslations } from 'next-intl';

import { CharacteristicsGrid } from './CharacteristicsGrid';
import { PendingQueue } from './PendingQueue';

import { useProfile } from '@/components/character-profile/ProfileContext';
import { HudSection } from '@/components/hud/form';
import type { StatsTabProps } from '@/components/systems/types';
import { SHEET_SLOT } from '@/systems/wfrp/rules/slots';
import { SkillsList } from '@/systems/wfrp/ui/skills/SkillsList';

export function StatsTab({ section, onRoll, canRoll }: StatsTabProps) {
    const { sheet, campaignId, characterId } = useProfile();

    const t = useTranslations('characterProfile.wfrp');

    const block = SHEET_SLOT.read(sheet.systemSlot);

    if (!block) return null;

    return section === 'top' ? (
        <HudSection title={t('characteristics')}>
            <CharacteristicsGrid
                block={block}
                onRoll={onRoll}
                canRoll={canRoll}
            />
            {block.pending && (sheet.viewer.isDM || sheet.viewer.isOwner) && (
                <PendingQueue
                    campaignId={campaignId}
                    characterId={characterId}
                    pending={block.pending}
                />
            )}
        </HudSection>
    ) : (
        <HudSection title={t('skills')}>
            <SkillsList block={block} onRoll={onRoll} canRoll={canRoll} />
        </HudSection>
    );
}
