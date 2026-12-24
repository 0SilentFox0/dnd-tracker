'use client';

import { useTranslations } from 'next-intl';

import type { WizardStep } from '@/systems/d20/rules/choices/wizard';

const FEAT_SOURCE = {
    background: 'background',
    backgroundFeat: 'background',
    race: 'race',
    feat: 'other',
} as const;

const featSourceOf = ({ choice, source }: WizardStep) => {
    if (source.owner !== 'class') return FEAT_SOURCE[source.owner];

    if (choice?.featTypes?.includes('fightingStyle')) return 'fightingStyle';

    return choice?.featTypes?.includes('epicBoon') ? 'epicBoon' : 'asi';
};

/** Which step this is, where its choice comes from and what it gives */
export function WizardStepHead({
    step,
    index,
    total,
}: {
    step: WizardStep;
    index: number;
    total: number;
}) {
    const t = useTranslations('choices');

    const { kind, choice, source } = step;

    const sourceKey =
        source.owner === 'class' && source.level !== undefined
            ? 'classLevel'
            : source.owner;

    return (
        <>
            <p className="hud-sc text-xs text-hud-muted">
                {t('wizard.step', { n: index + 1, total })}
            </p>
            <dl className="space-y-1 text-sm">
                <div className="flex gap-2">
                    <dt className="text-hud-muted">
                        {t('wizard.sourceLabel')}
                    </dt>
                    <dd>
                        {sourceKey === 'background' && !source.name
                            ? t('wizard.source.backgroundNone')
                            : t(`wizard.source.${sourceKey}`, {
                                  name: source.name,
                                  level: source.level ?? 0,
                              })}
                    </dd>
                </div>
                <div className="flex gap-2">
                    <dt className="text-hud-muted">{t('wizard.givesLabel')}</dt>
                    <dd>
                        {t(
                            `wizard.gives.${kind === 'background' ? 'background' : (choice?.kind ?? 'subclass')}`
                        )}
                    </dd>
                </div>
            </dl>
            {choice?.kind === 'feat' && (
                <p className="text-xs text-hud-muted">
                    {t(`wizard.featSource.${featSourceOf(step)}`, {
                        name: source.name,
                        class: source.name,
                        level: source.level ?? 0,
                    })}
                </p>
            )}
        </>
    );
}
