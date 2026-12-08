'use client';

import { useTranslations } from 'next-intl';
import { Sparkles } from 'lucide-react';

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
                    <li key={i} className="flex items-start gap-2 text-sm">
                        <Sparkles aria-hidden className="mt-0.5 size-4 shrink-0 text-hud-muted" />
                        <div className="min-w-0 flex-1">
                            <AbilityFlow summary={line} variant="card" />
                        </div>
                    </li>
                ))}
            </ul>
        </section>
    );
}
