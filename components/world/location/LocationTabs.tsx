'use client';

import { useTranslations } from 'next-intl';

import { HudChipTabs } from '@/components/hud/page';
import type { LocationTab } from '@/types/world-location';

export function LocationTabs({
    active,
    tabs,
    onSelect,
}: {
    active: LocationTab;
    tabs: LocationTab[];
    onSelect: (tab: LocationTab) => void;
}) {
    const t = useTranslations('world.location.tabs');

    const tl = useTranslations('worldLocation.tabs');

    return (
        <HudChipTabs
            ariaLabel={t('label')}
            items={tabs.map((tab) => ({
                key: tab,
                label: tab === 'lore' ? t('lore') : tl(tab),
                active: active === tab,
                onSelect: () => onSelect(tab),
            }))}
        />
    );
}
