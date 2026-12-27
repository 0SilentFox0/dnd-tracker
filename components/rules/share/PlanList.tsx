'use client';

import { useTranslations } from 'next-intl';

import { PlanRow } from './PlanRow';

import { LoadingState } from '@/components/common/states';
import type { RulesImport } from '@/lib/hooks/rules-share';

export function PlanList({ plan }: { plan: NonNullable<RulesImport['plan']> }) {
    const t = useTranslations('rulesShare.import');

    if (plan.isLoading) return <LoadingState label={t('loading')} />;

    const nameOf = (key: string) =>
        plan.entries.find((e) => e.key === key)?.name ?? key;

    return (
        <div className="space-y-3">
            <p className="text-sm text-hud-muted">{t('addedDisabled')}</p>
            {plan.foreignSystem && (
                <p className="text-sm text-hud-accent">{t('foreignSystem')}</p>
            )}
            {plan.room && (
                <p className="text-xs text-hud-muted">
                    {t('room', {
                        mechanics: plan.room.mechanic,
                        scales: plan.room.scale,
                        conditions: plan.room.condition,
                    })}
                </p>
            )}
            <ul className="space-y-2">
                {plan.entries.map((entry) => (
                    <PlanRow
                        key={entry.key}
                        entry={entry}
                        sentences={plan.texts[entry.key] ?? []}
                        needs={entry.needs.map(nameOf)}
                        onChoose={(choice) => plan.choose(entry.key, choice)}
                    />
                ))}
            </ul>
        </div>
    );
}
