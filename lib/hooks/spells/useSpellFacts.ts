'use client';

import { useTranslations } from 'next-intl';

import type { SpellCardModel } from '@/lib/utils/spells/card-model';

const COSTS = new Set(['action', 'bonusAction', 'reaction', 'long']);

/** Casting time and range of a spell in words */
export function useSpellFacts() {
    const t = useTranslations('spells.card');

    const tc = useTranslations('spells.costs');

    const unit = useTranslations('gameTerms.distanceUnit');

    return ({ timeLabelKey: time, range }: SpellCardModel) => ({
        time: time && COSTS.has(time) ? tc(time as 'action') : time,
        range:
            range === 'self'
                ? t('self')
                : range && /^\d+$/.test(range)
                  ? `${range} ${unit('ft')}`
                  : range,
    });
}
