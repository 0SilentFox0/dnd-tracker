'use client';

import { useTranslations } from 'next-intl';

import type { FormFieldProps } from '@/components/systems/types';
import { LabeledNumberInput } from '@/components/ui/labeled-input';

export function MoraleField({
    combatStats: { data, set },
    rules,
}: FormFieldProps) {
    const tc = useTranslations('gameTerms.stats');

    const { enabled, cap } = rules.morale;

    if (!enabled) return null;

    return (
        <LabeledNumberInput
            id="morale"
            label={tc('moral')}
            labelClassName="text-xs leading-tight"
            min={-cap}
            max={cap}
            emptyValue={0}
            value={data.morale}
            onChange={(v) => set('morale', v)}
            containerClassName="w-full min-w-0"
            className="w-full"
        />
    );
}
