'use client';

import { useTranslations } from 'next-intl';

import {
    ADVANCE_FILTERS,
    type AdvanceView,
    SKILL_GROUPS,
} from './useAdvanceView';

import { SearchInput } from '@/components/common/fields/SearchInput';
import { HudChipTabs } from '@/components/hud/page';

export function AdvanceToolbar({ view }: { view: AdvanceView }) {
    const t = useTranslations('wfrpAdvancement.ui');

    return (
        <div className="grid gap-2">
            <SearchInput
                value={view.query}
                onChange={view.setQuery}
                label={t('search')}
                placeholder={t('search')}
                className="max-w-md"
            />
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                <HudChipTabs
                    wrap
                    ariaLabel={t('filterLabel')}
                    items={ADVANCE_FILTERS.map((key) => ({
                        key,
                        label: t(`filters.${key}`),
                        active: view.filter === key,
                        onSelect: () => view.setFilter(key),
                    }))}
                />
                <div className="flex items-center gap-2">
                    <span className="hud-label">{t('groupLabel')}</span>
                    <HudChipTabs
                        wrap
                        ariaLabel={t('groupLabel')}
                        items={SKILL_GROUPS.map((key) => ({
                            key,
                            label: t(`groups.${key}`),
                            active: view.group === key,
                            onSelect: () => view.setGroup(key),
                        }))}
                    />
                </div>
            </div>
        </div>
    );
}
