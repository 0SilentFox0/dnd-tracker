'use client';

import { useTranslations } from 'next-intl';

import type { OwnSlotPool } from '@/components/systems/types';
import { spellLevelRoman } from '@/lib/constants/spells/spells';
import { PACT_KEY } from '@/systems/d20/constants/slots';
import type { CharacterSheet } from '@/types/characters/sheet';

export function usePactPools({ pact }: CharacterSheet): OwnSlotPool[] {
    const t = useTranslations('characterProfile.magic');

    if (!pact) return [];

    const { current, max, level } = pact;

    return [
        {
            key: PACT_KEY,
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
