'use client';

import { useTranslations } from 'next-intl';

import type { HeroKind } from '@/lib/constants/characters/hero-kinds';

export function useArchetypeOptions(archetypes: readonly HeroKind[] = []) {
    const t = useTranslations('characters.archetypes');

    const options = archetypes.map((key) => ({
        value: String(key),
        label: t(`${key}.name`),
    }));

    return { options, universalLabel: t('universal.name') };
}
