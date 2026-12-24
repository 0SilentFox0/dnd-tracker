'use client';

import { useTranslations } from 'next-intl';

import { CombatRow } from '@/components/character-profile/combat/CombatRow';
import type { SheetStateRowProps } from '@/components/systems/types';
import { MAX_EXHAUSTION } from '@/systems/d20/constants/exhaustion';

export function ExhaustionRow({ rest }: SheetStateRowProps) {
    const t = useTranslations('characterProfile.combat');

    return (
        <CombatRow
            label={t('exhaustionLevel')}
            value={`${rest.exhaustion ?? 0} / ${MAX_EXHAUSTION}`}
        />
    );
}
