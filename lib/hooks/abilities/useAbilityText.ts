'use client';

import { useMemo } from 'react';

import { useSegmentText } from './text/useSegmentText';

import { useTranslator } from '@/lib/i18n/react/use-translator';
import { describeEffect } from '@/lib/utils/abilities/registry/effects';
import type { Effect } from '@/lib/utils/abilities/schema';
import { draftSegments, joinSegments } from '@/lib/utils/abilities/segments';
import { withScaleNames } from '@/lib/utils/rules/scales/label';
import type { SpellEffect } from '@/lib/utils/spells/model/schema';

type NamedScale = Parameters<typeof withScaleNames>[1];

const NO_SCALES: NamedScale = [];

/** `scales`: the campaign's, so a summary reads their names instead of ids */
export function useAbilityText(scales: NamedScale = NO_SCALES) {
    const t = useTranslator('abilityRegistry');

    const ready = useSegmentText();

    return useMemo(
        () => ({
            ...ready,
            effect: (e: Effect | SpellEffect) =>
                joinSegments(
                    t,
                    draftSegments(() =>
                        describeEffect(withScaleNames(e, scales))
                    )
                ),
        }),
        [t, ready, scales]
    );
}
