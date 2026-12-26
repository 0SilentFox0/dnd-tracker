'use client';

import { useMemo } from 'react';

import { IssueGroupCard } from './CompendiumReportCards';

import { useTranslator } from '@/lib/i18n/react/use-translator';
import { destination } from '@/lib/utils/compendium-import/flow';
import {
    groupIssues,
    infoSummary,
    splitInfoIssues,
} from '@/lib/utils/compendium-import/labels';
import type { CompendiumReport as Report } from '@/types/content/compendium-import';

export function ReportFollowUps({
    campaignId,
    report,
    committed,
}: {
    campaignId: string;
    report: Report;
    committed: boolean;
}) {
    const t = useTranslator('compendium');

    const { actions: manualActions, info } = useMemo(
        () => splitInfoIssues(report.nextActions),
        [report.nextActions]
    );

    const groups = useMemo(
        () =>
            groupIssues(
                t,
                manualActions.filter((issue) => issue.severity !== 'error')
            ),
        [t, manualActions]
    );

    const actionLink = (code: string, path: string) =>
        destination(campaignId, {
            ...report.rows.find(
                (r) =>
                    path.startsWith(r.canonicalKey) ||
                    r.issues.some(
                        (owned) => owned.code === code && owned.path === path
                    )
            ),
            code,
        });

    return (
        <>
            {groups.length > 0 && (
                <div className="space-y-2">
                    <h3 className="hud-sc text-base text-hud-ink">
                        {t('report.next')}
                    </h3>
                    <ul className="space-y-2">
                        {groups.map((group) => (
                            <IssueGroupCard
                                key={group.code}
                                group={group}
                                link={committed ? actionLink : undefined}
                            />
                        ))}
                    </ul>
                </div>
            )}
            {info.length > 0 && (
                <p className="text-hud-muted">
                    {t('report.infoNote', { summary: infoSummary(t, info) })}
                </p>
            )}
            {report.omittedIssues > 0 && (
                <p>
                    {t('report.omitted', {
                        count: report.omittedIssues,
                        codes: Object.entries(report.issueCounts)
                            .map(([code, n]) =>
                                t('report.codeCount', { code, count: n })
                            )
                            .join('; '),
                    })}
                </p>
            )}
        </>
    );
}
