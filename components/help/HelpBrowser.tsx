'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { SearchInput } from '@/components/common/fields/SearchInput';
import { ErrorState, LoadingState } from '@/components/common/states';
import {
    HelpAreaList,
    type HelpRow,
    HelpRowLink,
} from '@/components/help/HelpAreaList';
import { HudChipTabs } from '@/components/hud/page';
import { useHelpQuery, useHelpSearch } from '@/lib/hooks/help';
import type { OnboardingAudience } from '@/lib/onboarding/types';
import { isForRole } from '@/lib/utils/help';

const ROLES = [
    { key: 'all', labelKey: 'helpRoleAll' },
    { key: 'dm', labelKey: 'helpRoleDm' },
    { key: 'player', labelKey: 'helpRolePlayer' },
] as const;

/** Mounted only while there is a query, so the help texts load on demand */
function HelpMatches({ query, rows }: { query: string; rows: HelpRow[] }) {
    const t = useTranslations('common.helpSearch');

    const { hits, status, retry } = useHelpSearch(query, true);

    if (status === 'loading') return <LoadingState />;

    if (status === 'error')
        return <ErrorState error={null} onRetry={retry} />;

    const found = hits.flatMap(({ slug, snippet }) => {
        const row = rows.find((r) => r.slug === slug);

        return row ? [{ row, snippet }] : [];
    });

    if (!found.length)
        return (
            <p className="px-3 py-6 text-center text-sm text-hud-muted">
                {t('empty')}
            </p>
        );

    return (
        <ul aria-label={t('results')} className="space-y-1">
            {found.map(({ row, snippet }) => (
                <HelpRowLink
                    key={row.slug}
                    row={row}
                    snippet={snippet}
                    area={t(`areas.${row.area}`)}
                />
            ))}
        </ul>
    );
}

export function HelpBrowser({
    rows,
    initialQuery,
    initialRole,
}: {
    rows: HelpRow[];
    initialQuery: string;
    initialRole: OnboardingAudience;
}) {
    const t = useTranslations('common.helpSearch');

    const tUi = useTranslations('onboarding.ui');

    const search = useHelpQuery(initialQuery);

    const [role, setRole] = useState(initialRole);

    const visible =
        role === 'all' ? rows : rows.filter((row) => isForRole(row, role));

    return (
        <div className="space-y-3 px-4 sm:px-0">
            <SearchInput
                value={search.query}
                onChange={search.set}
                label={t('placeholder')}
                placeholder={t('placeholder')}
            />
            <HudChipTabs
                ariaLabel={tUi('helpRoleLabel')}
                items={ROLES.map(({ key, labelKey }) => ({
                    key,
                    label: tUi(labelKey),
                    active: role === key,
                    onSelect: () => setRole(key),
                }))}
            />
            {search.query.trim() ? (
                <HelpMatches query={search.query} rows={visible} />
            ) : (
                <HelpAreaList rows={visible} />
            )}
        </div>
    );
}
