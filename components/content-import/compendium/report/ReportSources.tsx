'use client';

import { useMemo } from 'react';

import { CompendiumCoverage } from './CompendiumCoverage';

import { useTranslator } from '@/lib/i18n/react/use-translator';
import {
    editionLabel,
    sourceLabel,
    splitCategories,
} from '@/lib/utils/compendium-import/labels';
import type { CompendiumReport as Report } from '@/types/content/compendium-import';

export function ReportSources({ report }: { report: Report }) {
    const t = useTranslator('compendium');

    const categories = useMemo(
        () => splitCategories(report.countsByCategory),
        [report.countsByCategory]
    );

    return (
        <div className="space-y-4">
            <ul className="text-hud-muted">
                {report.sources.map((source, index) => (
                    <li key={index}>{sourceLabel(t, source)}</li>
                ))}
            </ul>
            <p>
                {Object.entries(report.editionSummary)
                    .map(([key, value]) =>
                        t('report.editionCount', {
                            edition: editionLabel(t, key),
                            count: value,
                        })
                    )
                    .join('; ')}
            </p>
            <CompendiumCoverage categories={categories} />
        </div>
    );
}
