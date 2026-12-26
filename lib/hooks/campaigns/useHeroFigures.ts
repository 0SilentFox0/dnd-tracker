'use client';

import { useTranslations } from 'next-intl';

import { useText } from '@/lib/i18n/react/use-text';
import type { HeroFigures } from '@/types/campaign/campaigns';

/** Texts of the figures a hero has in its system, in the order of the card */
export function useHeroFigures() {
    const t = useTranslations('dashboard.hero');

    const text = useText();

    return ({ armorClass, speed, figures }: HeroFigures): string[] => [
        ...(armorClass === null ? [] : [t('armorClass', { value: armorClass })]),
        ...(speed === null ? [] : [t('speed', { value: speed })]),
        ...figures.map(({ label, value }) => `${text(label)} ${value}`),
    ];
}
