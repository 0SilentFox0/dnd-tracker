'use client';
import { type ReactNode, useState } from 'react';
import Link from 'next/link';

import { CompendiumMediaSummary } from './CompendiumMediaSummary';
import { ReportFollowUps } from './ReportFollowUps';
import { ReportRecords } from './ReportRecords';
import { ReportSources } from './ReportSources';

import { SourceNotes } from '@/components/content-import/shared/SourceNotes';
import { HudChipTabs } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import { useReportRows } from '@/lib/hooks/compendium-import';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { downloadText } from '@/lib/utils/common/browser/download-text';
import type { CompendiumReport as Report } from '@/types/content/compendium-import';

export type ReportTab = 'records' | 'deps' | 'sources' | 'media';

export function CompendiumReportTabs({
    campaignId,
    report,
    committed = false,
    initialTab = 'records',
    deps,
    activeTab,
    onTabChange,
}: {
    campaignId: string;
    report: Report;
    committed?: boolean;
    initialTab?: ReportTab;
    deps?: ReactNode;
    activeTab?: ReportTab;
    onTabChange?: (tab: ReportTab) => void;
}) {
    const t = useTranslator('compendium');

    const [ownTab, setOwnTab] = useState(initialTab);

    const rows = useReportRows(report.rows);

    const [notes, setNotes] = useState<{
        kind: string;
        targetId: string;
    } | null>(null);

    const unresolved = report.nextActions.filter(
        (issue) => issue.code === 'UNRESOLVED_REF'
    ).length;

    const withMedia = !committed && !!report.media;

    const tabs: Array<[ReportTab, string]> = [['records', t('report.records')]];

    if (deps && !committed)
        tabs.push(['deps', `${t('report.tabDeps')} (${unresolved})`]);

    tabs.push(['sources', t('report.sources')]);

    if (withMedia)
        tabs.push([
            'media',
            `${t('import.media.title')} (${report.media?.queued ?? 0})`,
        ]);

    const wanted = activeTab ?? ownTab;

    const tab = tabs.some(([key]) => key === wanted) ? wanted : 'records';

    const select = (next: ReportTab) => {
        setOwnTab(next);
        onTabChange?.(next);
    };

    return (
        <div className="space-y-4 text-sm break-words">
            <HudChipTabs
                ariaLabel={t('report.rows')}
                items={tabs.map(([key, label]) => ({
                    key,
                    label,
                    active: tab === key,
                    onSelect: () => select(key),
                }))}
            />
            {tab === 'records' && (
                <div className="space-y-4">
                    <ReportRecords
                        campaignId={campaignId}
                        report={report}
                        committed={committed}
                        rows={rows}
                        onNotes={setNotes}
                    />
                    <ReportFollowUps
                        campaignId={campaignId}
                        report={report}
                        committed={committed}
                    />
                </div>
            )}
            {tab === 'deps' && deps}
            {tab === 'sources' && <ReportSources report={report} />}
            {tab === 'media' && report.media && (
                <CompendiumMediaSummary media={report.media} />
            )}
            <p>{t('report.backstories')}</p>
            <Button
                variant="outline"
                className="h-auto whitespace-normal"
                asChild
            >
                <Link href={`/campaigns/${campaignId}/dm/characters`}>
                    {t('report.createCharacters')}
                </Link>
            </Button>
            <p>{t('report.dmMaterials')}</p>
            <Button
                variant="outline"
                onClick={() =>
                    downloadText(
                        `compendium-report-${report.runId ?? 'preview'}.json`,
                        JSON.stringify(report, null, 2),
                        'application/json'
                    )
                }
            >
                {t('report.download')}
            </Button>
            {notes && <SourceNotes campaignId={campaignId} {...notes} />}
        </div>
    );
}
