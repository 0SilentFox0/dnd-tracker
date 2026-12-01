'use client';

import { useTranslations } from 'next-intl';

import type { FieldProps } from './FieldRenderer';

import { SelectField } from '@/components/ui/select-field';
import { ABILITY_KEYS, type AbilityKey } from '@/lib/constants/abilities';

type Value = { ability: AbilityKey } | undefined;

export function SaveAbilityField({ id, value, onChange }: FieldProps<Value>) {
    const t = useTranslations('abilityEditor.fields');

    return (
        <SelectField
            id={id}
            value={value?.ability ?? 'none'}
            options={[
                { value: 'none', label: t('saveAbilityNone') },
                ...ABILITY_KEYS.map((k) => ({
                    value: k,
                    label: k.toUpperCase(),
                })),
            ]}
            onValueChange={(next) =>
                onChange(
                    next === 'none' ? undefined : { ability: next as AbilityKey }
                )
            }
        />
    );
}
