'use client';

import { useTranslations } from 'next-intl';

import { MutationEffects } from './MutationEffects';

import { useText } from '@/lib/hooks/systems-kit';
import type { GrantSummary } from '@/systems/wfrpcorruption/rules/types';

export function GrantSummaryView({
    summary,
    name,
}: {
    summary: GrantSummary;
    name?: string;
}) {
    const t = useTranslations('wfrpCorruption');

    const text = useText();

    const { test, mutation, exposure } = summary;

    return (
        <ul className="space-y-2 text-sm text-hud-bone">
            <li>
                {t('points', {
                    points: summary.total,
                    threshold: summary.threshold,
                })}
            </li>
            {exposure && (
                <li>
                    {t('summary.exposure', {
                        degree: t(`grant.degrees.${exposure.degree}`),
                        skill: t(`grant.skills.${exposure.skill}`),
                        roll: exposure.test.roll,
                        target: exposure.test.target,
                        sl: exposure.test.sl,
                        points: summary.points,
                    })}
                </li>
            )}
            {!test && !exposure && <li>{t('summary.noTest')}</li>}
            {summary.pointsCapped && <li>{t('summary.pointsCapped')}</li>}
            {test && (
                <li>
                    {t('summary.test', {
                        roll: test.roll,
                        target: test.target,
                        sl: test.sl,
                    })}{' '}
                    ·{' '}
                    {test.outcome === 'success' || test.outcome === 'critical'
                        ? t('summary.passed')
                        : t('summary.failed')}
                </li>
            )}
            {mutation && (
                <li className="space-y-1">
                    <p className="font-medium text-hud-ink">
                        {t('summary.mutation')} · {t(`kinds.${mutation.kind}`)}
                    </p>
                    <p className="text-xs text-hud-muted">
                        {t('summary.typeRoll', { roll: mutation.typeRoll })}
                    </p>
                    <p>{text(mutation.text)}</p>
                    <MutationEffects effects={mutation.effects} />
                </li>
            )}
            {summary.soulLost && name && (
                <li className="text-hud-danger">
                    {t('soulLost', { name, kind: summary.soulLost })}
                </li>
            )}
            {summary.capped && <li>{t('summary.capped')}</li>}
        </ul>
    );
}
