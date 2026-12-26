'use client';

import { useTranslations } from 'next-intl';

import type { FieldProps } from './FieldRenderer';
import { useScaleOptions } from './scale-options';

import { SelectField } from '@/components/ui/select-field';
import { useText } from '@/lib/i18n/react/use-text';
import { scaleLabel } from '@/lib/utils/rules/scales/schema';

export function ScaleSelectField({
    id,
    value,
    onChange,
    meta,
}: FieldProps<string | undefined>) {
    const t = useTranslations('abilityEditor.scalePicker');

    const text = useText();

    const scales = useScaleOptions();

    const options = scales.map((scale) => {
        const name = text(scaleLabel(scale));

        return {
            value: scale.id,
            label: scale.enabled ? name : t('disabled', { name }),
        };
    });

    if (value && !scales.some((s) => s.id === value))
        options.unshift({ value, label: t('deleted') });

    if (options.length === 0)
        return <p className="text-sm text-muted-foreground">{t('none')}</p>;

    return (
        <SelectField
            id={id}
            value={value ?? ''}
            options={options}
            placeholder={t('placeholder')}
            allowNone={meta.optional}
            noneLabel="—"
            onValueChange={(v) => onChange(v === '' ? undefined : v)}
        />
    );
}
