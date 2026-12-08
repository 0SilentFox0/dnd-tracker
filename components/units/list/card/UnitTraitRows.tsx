'use client';

import { useTranslations } from 'next-intl';

import { AbilityFlow } from '@/components/abilities/flow/AbilityFlow';
import type { AbilityFlowSummary } from '@/lib/utils/abilities/segments';

export function UnitTraitRows({ traits }: { traits: AbilityFlowSummary[] }) {
    const t = useTranslations('units.card.sections');

    if (!traits.length) return null;

    return (
        <section className="space-y-1.5">
            <h4 className="hud-label">{t('traits')}</h4>
            <ul className="space-y-1.5">
                {traits.map((line, i) => (
                    <li key={i} className="min-w-0 text-sm">
                        <AbilityFlow summary={line} variant="card" />
                    </li>
                ))}
            </ul>
        </section>
    );
}
