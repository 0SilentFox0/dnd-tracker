'use client';

import { useTranslations } from 'next-intl';

import { useProfile } from '@/components/character-profile/ProfileContext';
import { SHEET_SLOT } from '@/systems/wfrp/rules/slots';
import { HeroStatTile } from '@/systems/wfrp/ui/HeroStatTile';

export function CorruptionStat() {
    const { sheet } = useProfile();

    const t = useTranslations('wfrpCorruption.chip');

    const c = SHEET_SLOT.read(sheet.systemSlot)?.corruption;

    return c ? (
        <HeroStatTile
            label={t('label')}
            short={t('short')}
            value={`${c.points}/${c.threshold}`}
        />
    ) : null;
}
