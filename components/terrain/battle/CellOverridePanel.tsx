'use client';

import { useTranslations } from 'next-intl';

import { HudToggleChip } from '@/components/hud';
import { materialsFor } from '@/lib/constants/terrain';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import type { CellOverride } from '@/lib/utils/terrain/battle-edit';

interface CellOverridePanelProps {
    value: CellOverride | null;
    onChange(value: CellOverride | null): void;
}

const MECHANICAL = (id: string) => {
    const flags = materialsFor('battle').find((m) => m.id === id)?.battle;

    return !!flags;
};

export function CellOverridePanel({ value, onChange }: CellOverridePanelProps) {
    const t = useTranslations('terrain.battle.cellOverride');

    const tDynamic = useTranslator('terrain');

    const options = materialsFor('battle').filter((m) => MECHANICAL(m.id) || m.id === 'stone');

    return (
        <section className="space-y-2" aria-label={t('title')}>
            <h3 className="hud-label">{t('title')}</h3>
            <p className="text-xs text-hud-muted">{t('hint')}</p>
            <div className="flex flex-wrap gap-1.5">
                <HudToggleChip active={value === null} onClick={() => onChange(null)}>
                    {t('fromMasks')}
                </HudToggleChip>
                <HudToggleChip active={value === 'none'} onClick={() => onChange('none')}>
                    {t('none')}
                </HudToggleChip>
                {options.map((m) => (
                    <HudToggleChip key={m.id} active={value === m.id} onClick={() => onChange(m.id)}>
                        {tDynamic(`materials.${m.id}`)}
                    </HudToggleChip>
                ))}
            </div>
        </section>
    );
}
