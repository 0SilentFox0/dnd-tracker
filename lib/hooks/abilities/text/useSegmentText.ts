'use client';

import { useContext, useEffect, useMemo } from 'react';

import { ScaleNamesContext } from './scale-names';

import { useTranslator } from '@/lib/i18n/react/use-translator';
import {
    type AbilityFlowSummary,
    flowSegments,
    joinSegments,
    linesText,
    nameConditions,
    nameScales,
    type Segment,
} from '@/lib/utils/abilities/segments';

const NONE: readonly never[] = [];

/** Words for ready segments. Loads no effect registry: describing an effect is `useAbilityText` */
export function useSegmentText() {
    const t = useTranslator('abilityRegistry');

    const { scales, conditions = NONE, want } = useContext(ScaleNamesContext);

    useEffect(want, [want]);

    return useMemo(() => {
        const named = (s: readonly Segment[]) =>
            nameConditions(nameScales(s, scales), conditions);

        const flows = (list: readonly AbilityFlowSummary[]) =>
            linesText(
                t,
                list.map((f) => named(flowSegments(f)))
            );

        return {
            segments: (s: readonly Segment[]) => joinSegments(t, named(s)),
            flows,
            flowsText: (list: readonly AbilityFlowSummary[]) =>
                flows(list).join(' · '),
            lines: (list: readonly (readonly Segment[])[]) =>
                linesText(t, list.map(named)),
        };
    }, [t, scales, conditions]);
}
