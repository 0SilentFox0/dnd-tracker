'use client';

import { useTranslations } from 'next-intl';
import { Wand2 } from 'lucide-react';

import { HudToolTile } from '@/components/hud/tool/HudToolTile';
import { SECTION_ICON_COMPONENTS } from '@/components/scenario/chips/SectionIcon';
import { SECTION_ICON_KEYS } from '@/lib/constants/campaign/scenario';
import type { SectionIconKey } from '@/types/campaign/scenario';

export function IconPicker({
    value,
    onChange,
}: {
    value: SectionIconKey | undefined;
    onChange: (icon: SectionIconKey | undefined) => void;
}) {
    const t = useTranslations('scenario.sectionHeader');

    const tIcons = useTranslations('scenario.sectionIcons');

    const label = t('icon', { icon: value ? tIcons(value) : t('auto') });

    return (
        <>
            <span className="sd-field-label">{label}</span>
            <div role="group" aria-label={label} className="sd-iconpick">
                <HudToolTile
                    variant="compact"
                    label={{ name: t('autoItem') }}
                    icon={Wand2}
                    state={{ active: !value }}
                    onClick={() => onChange(undefined)}
                />
                {SECTION_ICON_KEYS.map((key) => (
                    <HudToolTile
                        key={key}
                        variant="compact"
                        label={{ name: tIcons(key) }}
                        icon={SECTION_ICON_COMPONENTS[key]}
                        state={{ active: value === key }}
                        onClick={() => onChange(key)}
                    />
                ))}
            </div>
        </>
    );
}
