'use client';

import { useMemo } from 'react';

import { useSegmentText } from './text/useSegmentText';

import { useTranslator } from '@/lib/i18n/react/use-translator';
import { describeEffect } from '@/lib/utils/abilities/registry/effects';
import type { Effect } from '@/lib/utils/abilities/schema';
import { draftSegments, joinSegments } from '@/lib/utils/abilities/segments';
import type { SpellEffect } from '@/lib/utils/spells/model/schema';

export function useAbilityText() {
    const t = useTranslator('abilityRegistry');

    const ready = useSegmentText();

    return useMemo(
        () => ({
            ...ready,
            effect: (e: Effect | SpellEffect) =>
                joinSegments(
                    t,
                    draftSegments(() => describeEffect(e))
                ),
        }),
        [t, ready]
    );
}
