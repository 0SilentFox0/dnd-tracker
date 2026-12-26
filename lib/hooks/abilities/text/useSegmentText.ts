'use client';

import { useMemo } from 'react';

import { useTranslator } from '@/lib/i18n/react/use-translator';
import {
    type AbilityFlowSummary,
    flowSegments,
    joinSegments,
    linesText,
    type Segment,
} from '@/lib/utils/abilities/segments';

/** Words for ready segments. Loads no effect registry: describing an effect is `useAbilityText` */
export function useSegmentText() {
    const t = useTranslator('abilityRegistry');

    return useMemo(
        () => ({
            segments: (s: readonly Segment[]) => joinSegments(t, s),
            flows: (list: readonly AbilityFlowSummary[]) =>
                linesText(t, list.map(flowSegments)),
            flowsText: (list: readonly AbilityFlowSummary[]) =>
                linesText(t, list.map(flowSegments)).join(' · '),
            lines: (list: readonly (readonly Segment[])[]) =>
                linesText(t, list),
        }),
        [t]
    );
}
