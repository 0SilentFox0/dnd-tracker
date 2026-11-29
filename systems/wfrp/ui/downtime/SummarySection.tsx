'use client';

import { useTranslations } from 'next-intl';

import { PeriodSummaryView } from './PeriodSummaryView';

import { HudSection } from '@/components/hud/form';

export function SummarySection({
    summary,
}: {
    summary?: Parameters<typeof PeriodSummaryView>[0]['summary'];
}) {
    const t = useTranslations('wfrpDowntime');

    return (
        <HudSection title={t('tab.summaryTitle')}>
            {summary ? (
                <PeriodSummaryView summary={summary} />
            ) : (
                <p className="text-sm text-hud-muted">{t('tab.noSummary')}</p>
            )}
        </HudSection>
    );
}
