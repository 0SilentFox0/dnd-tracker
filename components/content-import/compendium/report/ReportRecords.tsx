'use client';

import { type Row, RowCard } from './CompendiumReportCards';

import { PagerNav } from '@/components/common/shell/PagerNav';
import { HudChipTabs } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import type { ReportRows } from '@/lib/hooks/compendium-import';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { REPORT_ROW_FILTERS } from '@/lib/utils/compendium-import/labels';
import type { CompendiumReport as Report } from '@/types/content/compendium-import';

export function ReportRecords({
    campaignId,
    report,
    committed,
    rows,
    onNotes,
}: {
    campaignId: string;
    report: Report;
    committed: boolean;
    rows: ReportRows;
    onNotes: (row: Row) => void;
}) {
    const t = useTranslator('compendium');

    const { filter, setFilter, pager, empty, hidden } = rows;

    const filterChips = (
        [
            ['changed', t('report.filterChanged')],
            ['manual', t('report.filterManual')],
            ['all', t('report.filterAll')],
        ] as const
    ).map(([key, label]) => ({
        key,
        label: `${label} (${report.rows.filter(REPORT_ROW_FILTERS[key]).length})`,
        active: filter === key,
        onSelect: () => setFilter(key),
    }));

    return (
        <div className="space-y-2">
            <HudChipTabs
                ariaLabel={t('report.filterLabel')}
                items={filterChips}
            />
            <ul className="grid grid-cols-1 items-start gap-3 @2xl:grid-cols-2 @5xl:grid-cols-3">
                {pager.pageItems.map((row, index) => (
                    <RowCard
                        key={`${row.canonicalKey}:${index}`}
                        row={row}
                        committed={committed}
                        onNotes={onNotes}
                        campaignId={campaignId}
                    />
                ))}
            </ul>
            {empty && <p className="text-hud-muted">{t('report.noRows')}</p>}
            {filter !== 'all' && hidden > 0 && (
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setFilter('all')}
                >
                    {t('report.showUnchanged', { count: hidden })}
                </Button>
            )}
            <PagerNav
                ariaLabel={t('report.rowsPager')}
                pager={pager}
                labels={{
                    prev: t('report.rowsPrev'),
                    next: t('report.rowsNext'),
                }}
            />
        </div>
    );
}
