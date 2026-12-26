'use client';
import { useTranslations } from 'next-intl';

import { HudChipTabs } from '@/components/hud/page';

const TABS = ['all', 'active', 'completed', 'failed', 'tracked'] as const;

export function QuestTabs({
    tab,
    count,
}: {
    tab: { value: string; set: (value: string) => void };
    count: (key: string) => number;
}) {
    const t = useTranslations('quests');

    return (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <HudChipTabs
                ariaLabel={t('status')}
                items={TABS.map((key) => ({
                    key,
                    label: `${t(key)} (${count(key)})`,
                    active: tab.value === key,
                    onSelect: () => tab.set(key),
                }))}
            />
        </div>
    );
}
