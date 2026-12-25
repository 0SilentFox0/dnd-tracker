'use client';

import { useTranslations } from 'next-intl';

import type { UnitFact, UnitPanelProps } from '@/components/systems/types';

export function useChallengeFact(model?: UnitPanelProps['model']): UnitFact[] {
    const t = useTranslations('units.view.facts');

    const { cr, xp } = model?.card.stats ?? { cr: null, xp: null };

    if (cr === null) return [];

    const value = xp === null ? cr : `${cr} (${t('xp', { value: xp })})`;

    return [[t('challenge'), value]];
}
