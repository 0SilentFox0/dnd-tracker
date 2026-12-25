'use client';

import { useTranslations } from 'next-intl';

import type { OwnSlotPool } from '@/components/systems/types';
import { spellLevelRoman } from '@/lib/constants/spells';
import type { CharacterSheet } from '@/types/character-sheet';

export function usePactPools({ pact }: CharacterSheet): OwnSlotPool[] {
    const t = useTranslations('characterProfile.magic');

    if (!pact) return [];

    const { current, max, level } = pact;

    return [
        {
            key: 'pact',
            ...pact,
            title: t('pact'),
            left: t('pactSlots', {
                current,
                max,
                level: spellLevelRoman(level),
            }),
        },
    ];
}
