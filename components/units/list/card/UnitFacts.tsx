'use client';

import { useTranslations } from 'next-intl';

import type { UnitCardModel } from '@/lib/utils/units/view/card-model';

export function UnitFacts({ facts }: { facts: UnitCardModel['facts'] }) {
    const t = useTranslations('units.card.facts');

    const lines = [
        facts.immunities.length
            ? t('immunities', { list: facts.immunities.join(', ') })
            : null,
        facts.multiattack ? t('multiattack', { count: facts.multiattack }) : null,
        facts.legendary ? t('legendary', { count: facts.legendary }) : null,
    ].filter(Boolean);

    if (!lines.length) return null;

    return <p className="text-xs text-hud-muted">{lines.join(' · ')}</p>;
}
