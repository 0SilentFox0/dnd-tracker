'use client';

import { useTranslations } from 'next-intl';

import type { FieldProps } from './FieldRenderer';

import { NumberInput } from '@/components/ui/number-input';
import { SelectField } from '@/components/ui/select-field';

const DEFAULT_FIXED_DC = 12;

type Mode = 'none' | 'caster' | 'fixed';

const modeOf = (value: true | number | undefined): Mode =>
    value === undefined ? 'none' : value === true ? 'caster' : 'fixed';

export function EscapeDcField({
    id,
    value,
    onChange,
}: FieldProps<true | number | undefined>) {
    const t = useTranslations('abilityEditor.fields');

    const mode = modeOf(value);

    const pick = (next: string) =>
        onChange(
            next === 'caster'
                ? true
                : next === 'fixed'
                  ? DEFAULT_FIXED_DC
                  : undefined
        );

    return (
        <div className="flex gap-2">
            <SelectField
                id={id}
                value={mode}
                options={[
                    { value: 'none', label: '—' },
                    { value: 'caster', label: t('escapeDcCaster') },
                    { value: 'fixed', label: t('escapeDcFixed') },
                ]}
                onValueChange={pick}
            />
            {typeof value === 'number' && (
                <NumberInput
                    min={5}
                    max={30}
                    emptyValue={DEFAULT_FIXED_DC}
                    aria-label={t('escapeDcFixed')}
                    value={value}
                    onChange={onChange}
                />
            )}
        </div>
    );
}
