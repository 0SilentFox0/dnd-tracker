'use client';

import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { useCampaignPricing, useSpellLabels } from '@/lib/hooks/spells';
import { cn } from '@/lib/utils';
import type { PricedSpell } from '@/lib/utils/battle/spell/pay/choice';
import type { SpellFlowStep } from '@/lib/utils/spells/flow-model';

export function SpellFlowSteps({
    steps,
    spell,
}: {
    steps: SpellFlowStep[];
    spell?: PricedSpell;
}) {
    const t = useTranslations('spells.view.flow.step');

    const labels = useSpellLabels();

    const campaignId = useParams<{ id?: string }>()?.id ?? '';

    const { byLevel } = useCampaignPricing(campaignId, spell);

    const text = (step: SpellFlowStep) => {
        if (step.kind === 'targeting')
            return t('targeting', { value: labels.targeting(step.targeting) });

        if (step.kind === 'resolution')
            return step.resolution.kind === 'systemTest'
                ? t('systemTest', { test: step.resolution.test })
                : t('resolution', { value: labels.resolution(step.resolution) });

        if (step.kind === 'dice') return t('dice', { value: step.dice });

        const change = [
            step.dice ? `+${step.dice}` : null,
            step.targets ? t('upcastTargets', { count: step.targets }) : null,
        ]
            .filter(Boolean)
            .join(', ');

        return t(byLevel ? 'upcastLevel' : 'upcast', { change });
    };

    return (
        <ol className="list-decimal space-y-2 pl-5 text-sm marker:text-hud-muted">
            {steps.map((step, i) => (
                <li
                    key={i}
                    className={cn(
                        'min-w-0 break-words text-hud-ink',
                        step.kind === 'dice' && step.damage && 'text-hud-accent-fg'
                    )}
                >
                    {text(step)}
                </li>
            ))}
        </ol>
    );
}
