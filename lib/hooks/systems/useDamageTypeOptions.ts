'use client';

import { useMemo } from 'react';

import { usePageSystem } from '@/lib/hooks/campaign-system';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { damageTypesOf } from '@/lib/utils/rules/systems/damage-types';

/** Picker options of the damage types of the page's campaign */
export function useDamageTypeOptions() {
    const system = usePageSystem();

    const t = useTranslator();

    return useMemo(
        () =>
            damageTypesOf(system).map(({ id, label }) => ({
                value: id,
                label: t(label),
            })),
        [system, t]
    );
}
