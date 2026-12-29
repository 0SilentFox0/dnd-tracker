'use client';

import { ChevronLeft } from 'lucide-react';

import { type SectionLabel, useVersionLabels } from './useVersionLabels';
import { VersionList } from './VersionList';
import { VersionPreview } from './VersionPreview';

import { ErrorState, LoadingState } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import type { useRulesHistory } from '@/lib/hooks/campaigns';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import type { RulesVersionSummary } from '@/types/rules-history';

type History = ReturnType<typeof useRulesHistory>;

interface VersionStepProps {
    version: RulesVersionSummary;
    history: History;
    /** The rollback button is shown */
    offered: boolean;
    isDirty: boolean;
    labelOf: SectionLabel;
    onBack: () => void;
}

function VersionStep({
    version,
    history: { preview, restore },
    offered,
    isDirty,
    labelOf,
    onBack,
}: VersionStepProps) {
    const t = useTranslator('rulesBuilder');

    const { date } = useVersionLabels(labelOf);

    const content = () => {
        if (preview.error)
            return (
                <ErrorState error={preview.error} onRetry={preview.reload} />
            );

        if (!preview.data) return <LoadingState />;

        return (
            <>
                {restore.isStale && (
                    <p role="alert" className="text-destructive">
                        {t(
                            restore.isReserveStale
                                ? 'magic.convert.stale'
                                : 'history.stale'
                        )}
                    </p>
                )}
                <VersionPreview
                    version={version}
                    preview={preview.data}
                    labelOf={labelOf}
                />
                {offered && (
                    <p className="text-sm text-hud-muted">
                        {t(
                            preview.data.conversion
                                ? 'history.noteMagic'
                                : 'history.note'
                        )}
                    </p>
                )}
                {offered && isDirty && (
                    <p className="text-sm text-destructive">
                        {t('history.unsaved')}
                    </p>
                )}
            </>
        );
    };

    return (
        <div className="space-y-4">
            <Button type="button" variant="ghost" size="sm" onClick={onBack}>
                <ChevronLeft aria-hidden />
                {t('history.versionOf', { date: date(version) })}
            </Button>
            {content()}
        </div>
    );
}

export function HistoryBody({
    version,
    onSelect,
    ...step
}: Omit<VersionStepProps, 'version' | 'onBack'> & {
    version: RulesVersionSummary | undefined;
    onSelect: (number: number | null) => void;
}) {
    const t = useTranslator('rulesBuilder');

    const { list } = step.history;

    if (list.error)
        return <ErrorState error={list.error} onRetry={list.reload} />;

    if (list.isLoading) return <LoadingState />;

    if (version)
        return (
            <VersionStep
                {...step}
                version={version}
                onBack={() => onSelect(null)}
            />
        );

    if (list.versions.length === 0)
        return (
            <p className="py-6 text-center text-hud-muted">
                {t('history.empty')}
            </p>
        );

    return (
        <VersionList
            versions={list.versions}
            labelOf={step.labelOf}
            onSelect={onSelect}
        />
    );
}
