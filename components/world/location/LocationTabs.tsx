'use client';

import { useTranslations } from 'next-intl';

import { HudChipTabs } from '@/components/hud/page';

export type LocationTab = 'lore';

export function LocationTabs({
    active,
    onSelect,
}: {
    active: LocationTab;
    onSelect: (tab: LocationTab) => void;
}) {
    const t = useTranslations('world.location.tabs');

    return (
        <HudChipTabs
            ariaLabel={t('label')}
            items={[
                {
                    key: 'lore',
                    label: t('lore'),
                    active: active === 'lore',
                    onSelect: () => onSelect('lore'),
                },
            ]}
        />
    );
}
