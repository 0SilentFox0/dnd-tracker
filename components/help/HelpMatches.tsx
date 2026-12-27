'use client';

import { useTranslations } from 'next-intl';

import { ErrorState, LoadingState } from '@/components/common/states';
import { type HelpRow, HelpRowLink } from '@/components/help/HelpAreaList';
import { useHelpSearch } from '@/lib/hooks/help';

/** Loaded and mounted only while there is a query: the search code and help texts are its own chunk */
export function HelpMatches({ query, rows }: { query: string; rows: HelpRow[] }) {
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
            <p className="ds-inset rounded-xl px-3 py-6 text-center text-sm text-hud-muted">
                {t('empty')}
            </p>
        );

    return (
        <ul aria-label={t('results')} className="ds-inset space-y-1 rounded-xl p-2">
            {found.map(({ row, snippet }) => (
                <HelpRowLink
                    key={row.slug}
                    row={row}
                    snippet={snippet}
                    showArea
                />
            ))}
        </ul>
    );
}
