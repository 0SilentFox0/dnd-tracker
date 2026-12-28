'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';

import { SearchInput } from '@/components/common/fields/SearchInput';
import { LoadingState } from '@/components/common/states';
import { HelpAreaCard } from '@/components/help/HelpAreaCard';
import { HelpAreaList, type HelpRow } from '@/components/help/HelpAreaList';
import { HudChipTabs } from '@/components/hud/page';
import { useHelpQuery } from '@/lib/hooks/help';
import {
    HELP_AREAS,
    type HelpArea,
    type OnboardingAudience,
} from '@/lib/onboarding/types';
import { isForRole } from '@/lib/utils/help';

const HelpMatches = dynamic(
    () => import('./HelpMatches').then((m) => m.HelpMatches),
    { loading: () => <LoadingState /> }
);

const ROLES = ['all', 'dm', 'player'] as const;

export function HelpBrowser({
    rows,
    initialQuery,
    initialRole,
    area,
    areaHints,
}: {
    rows: HelpRow[];
    initialQuery: string;
    initialRole: OnboardingAudience;
    area?: HelpArea;
    areaHints: Record<HelpArea, string>;
}) {
    const t = useTranslations('common.helpSearch');

    const tUi = useTranslations('onboarding.ui');

    const search = useHelpQuery(initialQuery);

    const [role, setRole] = useState(initialRole);

    const visible =
        role === 'all' ? rows : rows.filter((row) => isForRole(row, role));

    const rowsOf = (id: HelpArea) => visible.filter((row) => row.area === id);

    return (
        <div className="space-y-3">
            <SearchInput
                value={search.query}
                onChange={search.set}
                label={t('placeholder')}
                placeholder={t('placeholder')}
                className="max-w-xl"
            />
            <HudChipTabs
                ariaLabel={tUi('helpRoleLabel')}
                items={ROLES.map((key) => ({
                    key,
                    label:
                        key === 'all' ? tUi('helpRoleAll') : t(`roles.${key}`),
                    active: role === key,
                    onSelect: () => setRole(key),
                }))}
            />
            {search.query.trim() ? (
                <HelpMatches query={search.query} rows={visible} />
            ) : area ? (
                <HelpAreaList
                    rows={rowsOf(area)}
                    blank={!rows.some((row) => row.area === area)}
                />
            ) : (
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {HELP_AREAS.map((id) => {
                        const count = rowsOf(id).length;

                        return count ? (
                            <HelpAreaCard
                                key={id}
                                area={id}
                                count={count}
                                hint={areaHints[id]}
                            />
                        ) : null;
                    })}
                </div>
            )}
        </div>
    );
}
