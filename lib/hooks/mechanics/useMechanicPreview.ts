'use client';

import { useEffect, useEffectEvent, useState } from 'react';

import {
    type CustomMechanic,
    CustomMechanicSchema,
} from '@/lib/utils/rules/mechanics/custom-mechanics';
import {
    type MechanicOdds,
    type MechanicPreview,
    previewMechanic,
    previewOdds,
    type PreviewScale,
} from '@/lib/utils/rules/mechanics/mechanic-preview';
import type { Ruleset } from '@/lib/utils/rules/schema';

const DEBOUNCE_MS = 300;

export const PREVIEW_RUNS = 200;

export function useMechanicPreview(
    mechanic: CustomMechanic,
    rules: Ruleset,
    scale?: PreviewScale
) {
    const [seed, setSeed] = useState(1);

    const [result, setResult] = useState<{
        preview: MechanicPreview;
        odds: MechanicOdds;
    } | null>(null);

    // the form rebuilds both objects on every render
    const draft = JSON.stringify([mechanic, rules, scale]);

    const run = useEffectEvent(() => {
        const valid = CustomMechanicSchema.safeParse(mechanic).success;

        setResult(
            valid
                ? {
                      preview: previewMechanic(mechanic, rules, seed, scale),
                      odds: previewOdds(mechanic, rules, PREVIEW_RUNS, scale),
                  }
                : null
        );
    });

    useEffect(() => {
        const timer = setTimeout(() => run(), DEBOUNCE_MS);

        return () => clearTimeout(timer);
    }, [draft, seed]);

    return { result, rollAgain: () => setSeed((s) => s + 1) };
}
