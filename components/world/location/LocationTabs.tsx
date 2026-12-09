'use client';

import { useTranslations } from 'next-intl';

import '@/components/rich-page/rich-page.css';
import { HudButton } from '@/components/hud';
import { useRovingIndex } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
import type { LocationTab } from '@/types/world-location';

export const locationTabId = (base: string, tab: LocationTab) =>
    `${base}-tab-${tab}`;

export const locationTabPanelId = (base: string, tab: LocationTab) =>
    `${base}-tabpanel-${tab}`;

export function LocationTabs({
    idBase,
    active,
    tabs,
    onSelect,
}: {
    idBase: string;
    active: LocationTab;
    tabs: LocationTab[];
    onSelect: (tab: LocationTab) => void;
}) {
    const t = useTranslations('world.location.tabs');

    const tl = useTranslations('worldLocation.tabs');

    const tn = useTranslations('world.notes');

    const roving = useRovingIndex({
        count: tabs.length,
        active: Math.max(tabs.indexOf(active), 0),
        loop: true,
        onMove: (i) => onSelect(tabs[i]),
    });

    return (
        <div
            role="tablist"
            aria-label={t('label')}
            onKeyDown={roving.onKeyDown}
            data-tour="world.page-tabs"
            className="relative z-10 mt-3 flex flex-wrap justify-center gap-1 border-b border-hud-rule px-4"
        >
            {tabs.map((tab, i) => (
                <HudButton
                    key={tab}
                    ref={roving.itemRef(i)}
                    id={locationTabId(idBase, tab)}
                    role="tab"
                    aria-selected={tab === active}
                    aria-controls={locationTabPanelId(idBase, tab)}
                    tabIndex={roving.tabIndex(i)}
                    onClick={() => onSelect(tab)}
                    className={cn(
                        'loc-ribbon-tab hud-sc h-10 px-3 text-lg tracking-wide',
                        tab === active
                            ? 'text-hud-ink'
                            : 'text-hud-muted hover:text-hud-ink'
                    )}
                >
                    {tab === 'lore'
                        ? t('lore')
                        : tab === 'notes'
                          ? tn('tabs')
                          : tl(tab)}
                </HudButton>
            ))}
        </div>
    );
}
