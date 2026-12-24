'use client';

import { useTranslations } from 'next-intl';

import { HudPill } from '@/components/hud/page';
import type { ChoiceSummary } from '@/lib/utils/choices/summary';

export function ChoicePills({
    summary,
    ns,
}: {
    summary: ChoiceSummary;
    ns: 'feats' | 'backgrounds';
}) {
    const t = useTranslations(ns);

    return (
        <>
            {summary.items.map((choice) => (
                <HudPill key={choice.id}>
                    {choice.count > 1
                        ? t('card.choice', {
                              label: choice.label,
                              count: choice.count,
                          })
                        : choice.label}
                </HudPill>
            ))}
            {summary.more > 0 && (
                <HudPill>
                    {t('card.choicesMore', { count: summary.more })}
                </HudPill>
            )}
        </>
    );
}
